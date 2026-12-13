import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import { ERROR_CODES, MOVEMENT_TYPES, ORDER_STATUS } from '../utils/constants.js';
import { getJakartaDayRange } from '../utils/date.js';
import { formatIngredient } from './ingredient.service.js';
import { generateDailyRecap } from './recap.service.js';

export function formatOrder(order) {
  return {
    id: order.id,
    shiftId: order.shiftId,
    createdById: order.createdById,
    channel: order.channel,
    paymentMethod: order.paymentMethod,
    status: order.status,
    totalAmount: order.totalAmount,
    cancelledAt: order.cancelledAt ?? null,
    createdAt: order.createdAt,
    items: (order.items ?? []).map((item) => ({
      id: item.id,
      orderId: item.orderId,
      menuItemId: item.menuItemId,
      menuName: item.menuItem?.name ?? null,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      subtotal: item.subtotal,
    })),
  };
}

export async function createOrder({ channel, paymentMethod, items, userId }) {
  const openShift = await prisma.shift.findFirst({
    where: { status: 'OPEN' },
    orderBy: { openedAt: 'desc' },
  });

  if (!openShift) {
    throw ApiError.conflict(
      'Tidak ada shift yang sedang OPEN. Buka shift terlebih dahulu sebelum mencatat pesanan.',
      ERROR_CODES.SHIFT_NOT_OPEN
    );
  }

  // Gabungkan item dengan menuItemId yang sama agar kalkulasi harga & stok akurat
  const aggregatedItemsMap = new Map();
  for (const item of items) {
    const currentQty = aggregatedItemsMap.get(item.menuItemId) ?? 0;
    aggregatedItemsMap.set(item.menuItemId, currentQty + item.quantity);
  }

  const menuItemIds = [...aggregatedItemsMap.keys()];
  const menuItems = await prisma.menuItem.findMany({
    where: {
      id: { in: menuItemIds },
      isActive: true,
    },
    include: {
      recipes: {
        include: {
          ingredient: true,
        },
      },
    },
  });

  if (menuItems.length !== menuItemIds.length) {
    const foundIds = new Set(menuItems.map((m) => m.id));
    const missingIds = menuItemIds.filter((id) => !foundIds.has(id));
    throw ApiError.notFound(`Menu tidak ditemukan atau tidak aktif: ID ${missingIds.join(', ')}`);
  }

  const menuMap = new Map(menuItems.map((m) => [m.id, m]));

  // Hitung item pesanan di server dan akumulasi kebutuhan bahan baku
  let totalAmount = 0;
  const orderItemsData = [];
  const ingredientUsageMap = new Map();

  for (const [menuItemId, quantity] of aggregatedItemsMap.entries()) {
    const menu = menuMap.get(menuItemId);
    const unitPrice = menu.price;
    const subtotal = unitPrice * quantity;
    totalAmount += subtotal;

    orderItemsData.push({
      menuItemId,
      quantity,
      unitPrice,
      subtotal,
    });

    for (const recipe of menu.recipes) {
      const requiredQty = Number(recipe.quantity) * quantity;
      const prevQty = ingredientUsageMap.get(recipe.ingredientId) ?? 0;
      ingredientUsageMap.set(recipe.ingredientId, Number((prevQty + requiredQty).toFixed(2)));
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const usedIngredientIds = [...ingredientUsageMap.keys()];

    if (usedIngredientIds.length > 0) {
      const currentIngredients = await tx.ingredient.findMany({
        where: { id: { in: usedIngredientIds } },
      });

      const ingredientMap = new Map(currentIngredients.map((ing) => [ing.id, ing]));
      const insufficient = [];

      for (const [ingredientId, requiredQty] of ingredientUsageMap.entries()) {
        const ing = ingredientMap.get(ingredientId);
        const available = ing ? Number(ing.currentStock) : 0;
        if (!ing || !ing.isActive || available < requiredQty) {
          insufficient.push(
            `${ing?.name ?? `ID ${ingredientId}`} (butuh ${requiredQty} ${ing?.unit ?? ''}, tersedia ${available} ${ing?.unit ?? ''})`.trim()
          );
        }
      }

      if (insufficient.length > 0) {
        throw ApiError.conflict(`Stok bahan baku tidak mencukupi: ${insufficient.join('; ')}`);
      }
    }

    const createdOrder = await tx.order.create({
      data: {
        shiftId: openShift.id,
        createdById: userId,
        channel,
        paymentMethod,
        status: ORDER_STATUS.COMPLETED,
        totalAmount,
        items: {
          create: orderItemsData,
        },
      },
      include: {
        items: {
          include: {
            menuItem: {
              select: { name: true },
            },
          },
          orderBy: { id: 'asc' },
        },
      },
    });

    for (const [ingredientId, requiredQty] of ingredientUsageMap.entries()) {
      await tx.ingredient.update({
        where: { id: ingredientId },
        data: {
          currentStock: {
            decrement: requiredQty,
          },
        },
      });

      await tx.stockMovement.create({
        data: {
          ingredientId,
          type: MOVEMENT_TYPES.SALE,
          quantity: -requiredQty,
          orderId: createdOrder.id,
          shiftId: openShift.id,
          note: `Penjualan Order #${createdOrder.id}`,
          createdById: userId,
        },
      });
    }

    await tx.shift.update({
      where: { id: openShift.id },
      data: {
        totalRevenue: { increment: totalAmount },
        totalOrders: { increment: 1 },
      },
    });

    const allActiveIngredients = await tx.ingredient.findMany({
      where: { isActive: true },
      orderBy: { id: 'asc' },
    });

    const lowStock = allActiveIngredients
      .map(formatIngredient)
      .filter((ing) => ing.isLow)
      .map((ing) => ({
        id: ing.id,
        code: ing.code,
        name: ing.name,
        unit: ing.unit,
        currentStock: ing.currentStock,
        minStock: ing.minStock,
        criticalStock: ing.criticalStock,
        status: ing.status,
      }));

    return {
      order: formatOrder(createdOrder),
      lowStock,
    };
  });

  return result;
}

export async function listOrders({
  date,
  shiftId,
  channel,
  paymentMethod,
  page = 1,
  limit = 20,
} = {}) {
  const where = {};

  if (shiftId) {
    where.shiftId = shiftId;
  }

  if (channel) {
    where.channel = channel;
  }

  if (paymentMethod) {
    where.paymentMethod = paymentMethod;
  }

  if (date) {
    const { start, end } = getJakartaDayRange(date);
    where.createdAt = {
      gte: start,
      lte: end,
    };
  }

  const skip = (page - 1) * limit;

  const [total, orders] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: {
        items: {
          include: {
            menuItem: {
              select: { name: true },
            },
          },
          orderBy: { id: 'asc' },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    items: orders.map(formatOrder),
    pagination: {
      page,
      limit,
      total,
    },
  };
}

export async function getOrderById(id) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          menuItem: {
            select: { name: true },
          },
        },
        orderBy: { id: 'asc' },
      },
    },
  });

  if (!order) {
    throw ApiError.notFound('Pesanan tidak ditemukan');
  }

  return formatOrder(order);
}

/** Batalkan pesanan dan pulihkan persis pemakaian stok yang dicatat saat transaksi awal. */
export async function cancelOrder(id, userId) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id },
      include: {
        items: {
          include: { menuItem: { select: { name: true } } },
          orderBy: { id: 'asc' },
        },
      },
    });

    if (!order) throw ApiError.notFound('Pesanan tidak ditemukan');
    if (order.status !== ORDER_STATUS.COMPLETED) {
      throw ApiError.conflict('Pesanan sudah dibatalkan');
    }
    const orderShift = await tx.shift.findUnique({
      where: { id: order.shiftId },
      select: { id: true, status: true, date: true },
    });
    if (orderShift?.status === 'CLOSED') {
      throw ApiError.conflict('Pesanan tidak dapat dibatalkan karena shift sudah ditutup');
    }

    const saleMovements = await tx.stockMovement.findMany({
      where: { orderId: id, type: MOVEMENT_TYPES.SALE },
      orderBy: { id: 'asc' },
    });

    // Conditional update mencegah dua request bersamaan mengembalikan stok dua kali.
    const changed = await tx.order.updateMany({
      where: { id, status: ORDER_STATUS.COMPLETED },
      data: { status: ORDER_STATUS.CANCELLED, cancelledAt: new Date() },
    });
    if (changed.count !== 1) throw ApiError.conflict('Pesanan sudah dibatalkan');

    for (const sale of saleMovements) {
      const restoredQty = Math.abs(Number(sale.quantity));
      await tx.ingredient.update({
        where: { id: sale.ingredientId },
        data: { currentStock: { increment: restoredQty } },
      });
      await tx.stockMovement.create({
        data: {
          ingredientId: sale.ingredientId,
          type: MOVEMENT_TYPES.ADJUSTMENT,
          quantity: restoredQty,
          orderId: id,
          shiftId: order.shiftId,
          note: `Pembatalan Order #${id}`,
          createdById: userId,
        },
      });
    }

    // Hitung ulang dari pesanan selesai agar shift tetap akurat meski ada pembatalan bersamaan.
    const totals = await tx.order.aggregate({
      where: { shiftId: order.shiftId, status: ORDER_STATUS.COMPLETED },
      _sum: { totalAmount: true },
      _count: { _all: true },
    });
    await tx.shift.update({
      where: { id: order.shiftId },
      data: {
        totalRevenue: totals._sum.totalAmount ?? 0,
        totalOrders: totals._count._all,
      },
    });

    const recapDate = orderShift.date.toISOString().slice(0, 10);
    const recapExists = await tx.dailyRecap.findUnique({
      where: { date: new Date(`${recapDate}T00:00:00.000Z`) },
      select: { id: true },
    });
    if (recapExists) await generateDailyRecap(recapDate, tx);

    const cancelledOrder = await tx.order.findUnique({
      where: { id },
      include: {
        items: {
          include: { menuItem: { select: { name: true } } },
          orderBy: { id: 'asc' },
        },
      },
    });
    return formatOrder(cancelledOrder);
  });
}
