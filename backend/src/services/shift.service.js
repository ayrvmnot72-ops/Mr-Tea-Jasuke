import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import {
  ERROR_CODES,
  MOVEMENT_TYPES,
  ORDER_STATUS,
  SHIFT_STATUS,
} from '../utils/constants.js';
import { getJakartaDateOnly } from '../utils/date.js';
import { generateDailyRecap } from './recap.service.js';

export function formatShiftStockCount(sc) {
  return {
    id: sc.id,
    shiftId: sc.shiftId,
    ingredientId: sc.ingredientId,
    ingredientName: sc.ingredient?.name ?? null,
    unit: sc.ingredient?.unit ?? null,
    openingStock: Number(sc.openingStock),
    incomingStock: Number(sc.incomingStock),
    usedStock: Number(sc.usedStock),
    expectedStock: Number(sc.expectedStock),
    physicalStock: Number(sc.physicalStock),
    difference: Number(sc.difference),
  };
}

export function formatShift(shift, { includeStockCounts = true, initialStocks = null } = {}) {
  const base = {
    id: shift.id,
    date: shift.date instanceof Date ? shift.date.toISOString().slice(0, 10) : shift.date,
    shiftNumber: shift.shiftNumber,
    status: shift.status,
    openedById: shift.openedById,
    openedByName: shift.openedBy?.name ?? null,
    closedById: shift.closedById ?? null,
    openedAt: shift.openedAt,
    closedAt: shift.closedAt ?? null,
    totalRevenue: shift.totalRevenue,
    totalOrders: shift.totalOrders,
  };

  if (!includeStockCounts) {
    return base;
  }

  if (initialStocks) {
    base.stockCounts = initialStocks;
  } else {
    base.stockCounts = (shift.stockCounts ?? []).map(formatShiftStockCount);
  }

  return base;
}

async function buildInitialStockCountsForOpenShift(shift) {
  const [activeIngredients, lastClosedShift, shiftMovements] = await Promise.all([
    prisma.ingredient.findMany({
      where: { isActive: true },
      orderBy: { id: 'asc' },
    }),
    prisma.shift.findFirst({
      where: {
        status: SHIFT_STATUS.CLOSED,
        id: { not: shift.id },
      },
      orderBy: [{ closedAt: 'desc' }, { id: 'desc' }],
      include: {
        stockCounts: true,
      },
    }),
    prisma.stockMovement.findMany({
      where: { shiftId: shift.id },
    }),
  ]);

  const prevClosedMap = new Map(
    (lastClosedShift?.stockCounts ?? []).map((sc) => [sc.ingredientId, Number(sc.physicalStock)])
  );

  const incomingMap = new Map();
  const usedMap = new Map();

  for (const mov of shiftMovements) {
    const qty = Number(mov.quantity);
    if (mov.type === MOVEMENT_TYPES.INCOMING) {
      incomingMap.set(mov.ingredientId, (incomingMap.get(mov.ingredientId) ?? 0) + qty);
    } else if (mov.type === MOVEMENT_TYPES.SALE) {
      usedMap.set(mov.ingredientId, (usedMap.get(mov.ingredientId) ?? 0) + Math.abs(qty));
    }
  }

  return activeIngredients.map((ing) => {
    const currentStock = Number(ing.currentStock);
    const incomingStock = Number((incomingMap.get(ing.id) ?? 0).toFixed(2));
    const usedStock = Number((usedMap.get(ing.id) ?? 0).toFixed(2));
    const openingStock = prevClosedMap.has(ing.id)
      ? prevClosedMap.get(ing.id)
      : Number((currentStock - incomingStock + usedStock).toFixed(2));
    const expectedStock = Number((openingStock + incomingStock - usedStock).toFixed(2));

    return {
      id: 0,
      shiftId: shift.id,
      ingredientId: ing.id,
      ingredientName: ing.name,
      unit: ing.unit,
      openingStock,
      incomingStock,
      usedStock,
      expectedStock,
      physicalStock: currentStock,
      difference: 0,
    };
  });
}

export async function listShifts({ date, status } = {}) {
  const where = {};

  if (date) {
    where.date = new Date(`${date}T00:00:00.000Z`);
  }

  if (status) {
    where.status = status;
  }

  const shifts = await prisma.shift.findMany({
    where,
    include: {
      openedBy: {
        select: { name: true },
      },
    },
    orderBy: [{ date: 'desc' }, { shiftNumber: 'asc' }],
  });

  return shifts.map((s) => formatShift(s, { includeStockCounts: false }));
}

export async function getCurrentShift() {
  const openShift = await prisma.shift.findFirst({
    where: { status: SHIFT_STATUS.OPEN },
    include: {
      openedBy: {
        select: { name: true },
      },
    },
    orderBy: { openedAt: 'desc' },
  });

  if (!openShift) {
    return null;
  }

  const initialStocks = await buildInitialStockCountsForOpenShift(openShift);
  return formatShift(openShift, { includeStockCounts: true, initialStocks });
}

export async function getShiftById(id) {
  const shift = await prisma.shift.findUnique({
    where: { id },
    include: {
      openedBy: {
        select: { name: true },
      },
      stockCounts: {
        include: {
          ingredient: {
            select: { name: true, unit: true },
          },
        },
        orderBy: { ingredientId: 'asc' },
      },
    },
  });

  if (!shift) {
    throw ApiError.notFound('Shift tidak ditemukan');
  }

  if (shift.status === SHIFT_STATUS.OPEN && shift.stockCounts.length === 0) {
    const initialStocks = await buildInitialStockCountsForOpenShift(shift);
    return formatShift(shift, { includeStockCounts: true, initialStocks });
  }

  return formatShift(shift, { includeStockCounts: true });
}

export async function openShift({ shiftNumber, userId }) {
  // 1. Tidak boleh ada shift lain yang masih OPEN
  const existingOpenShift = await prisma.shift.findFirst({
    where: { status: SHIFT_STATUS.OPEN },
  });

  if (existingOpenShift) {
    throw ApiError.conflict(
      `Masih ada shift ${existingOpenShift.shiftNumber} yang berstatus OPEN. Tutup shift aktif terlebih dahulu.`
    );
  }

  // 2. Validasi urutan shift pada tanggal hari ini (Asia/Jakarta)
  const todayDate = getJakartaDateOnly();
  const todayShifts = await prisma.shift.findMany({
    where: { date: todayDate },
    orderBy: { shiftNumber: 'asc' },
  });

  const duplicateShift = todayShifts.find((s) => s.shiftNumber === shiftNumber);
  if (duplicateShift) {
    throw ApiError.conflict(`Shift ${shiftNumber} pada hari ini sudah pernah dibuka.`);
  }

  if (shiftNumber === 1 && todayShifts.length > 0) {
    throw ApiError.conflict('Shift 1 hanya dapat dibuka sebagai shift pertama pada hari berjalan.');
  }

  if (shiftNumber > 1) {
    const prevShift = todayShifts.find((s) => s.shiftNumber === shiftNumber - 1);
    if (!prevShift || prevShift.status !== SHIFT_STATUS.CLOSED) {
      throw ApiError.conflict(
        `Shift ${shiftNumber} hanya dapat dibuka setelah Shift ${shiftNumber - 1} selesai ditutup.`
      );
    }
  }

  const createdShift = await prisma.shift.create({
    data: {
      date: todayDate,
      shiftNumber,
      status: SHIFT_STATUS.OPEN,
      openedById: userId,
    },
    include: {
      openedBy: {
        select: { name: true },
      },
    },
  });

  const initialStocks = await buildInitialStockCountsForOpenShift(createdShift);
  return formatShift(createdShift, { includeStockCounts: true, initialStocks });
}

export async function closeShift({ shiftId, counts, userId }) {
  const shift = await prisma.shift.findUnique({
    where: { id: shiftId },
    include: {
      openedBy: {
        select: { name: true },
      },
    },
  });

  if (!shift) {
    throw ApiError.notFound('Shift tidak ditemukan');
  }

  if (shift.status === SHIFT_STATUS.CLOSED) {
    throw ApiError.conflict(
      'Shift ini sudah berstatus CLOSED',
      ERROR_CODES.SHIFT_ALREADY_CLOSED
    );
  }

  const activeIngredients = await prisma.ingredient.findMany({
    where: { isActive: true },
    orderBy: { id: 'asc' },
  });

  const countMap = new Map(counts.map((c) => [c.ingredientId, Number(c.physicalStock)]));
  const activeIdSet = new Set(activeIngredients.map((ing) => ing.id));

  // Pastikan seluruh bahan baku aktif diinput dan tidak ada ID bahan tidak dikenal
  const missingIngredients = activeIngredients.filter((ing) => !countMap.has(ing.id));
  const unknownIngredientIds = counts
    .filter((c) => !activeIdSet.has(c.ingredientId))
    .map((c) => c.ingredientId);

  if (missingIngredients.length > 0 || unknownIngredientIds.length > 0) {
    const validationErrors = [];
    if (missingIngredients.length > 0) {
      validationErrors.push({
        field: 'counts',
        message: `Hasil hitung fisik wajib mencakup seluruh bahan baku aktif. Belum diisi: ${missingIngredients
          .map((i) => `${i.code} (${i.name})`)
          .join(', ')}`,
      });
    }
    if (unknownIngredientIds.length > 0) {
      validationErrors.push({
        field: 'counts',
        message: `Bahan baku tidak ditemukan atau tidak aktif: ID ${unknownIngredientIds.join(', ')}`,
      });
    }
    throw ApiError.badRequest('Validasi input gagal', validationErrors);
  }

  // Ambil stok fisik penutupan shift sebelumnya sebagai acuan openingStock
  const lastClosedShift = await prisma.shift.findFirst({
    where: {
      status: SHIFT_STATUS.CLOSED,
      id: { not: shift.id },
    },
    orderBy: [{ closedAt: 'desc' }, { id: 'desc' }],
    include: {
      stockCounts: true,
    },
  });

  const prevClosedMap = new Map(
    (lastClosedShift?.stockCounts ?? []).map((sc) => [sc.ingredientId, Number(sc.physicalStock)])
  );

  const result = await prisma.$transaction(async (tx) => {
    const shiftMovements = await tx.stockMovement.findMany({
      where: { shiftId: shift.id },
    });

    const incomingMap = new Map();
    const usedMap = new Map();

    for (const mov of shiftMovements) {
      const qty = Number(mov.quantity);
      if (mov.type === MOVEMENT_TYPES.INCOMING) {
        incomingMap.set(mov.ingredientId, (incomingMap.get(mov.ingredientId) ?? 0) + qty);
      } else if (mov.type === MOVEMENT_TYPES.SALE) {
        usedMap.set(mov.ingredientId, (usedMap.get(mov.ingredientId) ?? 0) + Math.abs(qty));
      }
    }

    for (const ing of activeIngredients) {
      const currentSystemStock = Number(ing.currentStock);
      const incomingStock = Number((incomingMap.get(ing.id) ?? 0).toFixed(2));
      const usedStock = Number((usedMap.get(ing.id) ?? 0).toFixed(2));

      const openingStock = prevClosedMap.has(ing.id)
        ? prevClosedMap.get(ing.id)
        : Number((currentSystemStock - incomingStock + usedStock).toFixed(2));

      const expectedStock = Number((openingStock + incomingStock - usedStock).toFixed(2));
      const physicalStock = Number(countMap.get(ing.id).toFixed(2));
      const difference = Number((physicalStock - expectedStock).toFixed(2));

      await tx.shiftStockCount.upsert({
        where: {
          shiftId_ingredientId: {
            shiftId: shift.id,
            ingredientId: ing.id,
          },
        },
        update: {
          openingStock,
          incomingStock,
          usedStock,
          expectedStock,
          physicalStock,
          difference,
        },
        create: {
          shiftId: shift.id,
          ingredientId: ing.id,
          openingStock,
          incomingStock,
          usedStock,
          expectedStock,
          physicalStock,
          difference,
        },
      });

      // Selaraskan stok sistem ke stok fisik dan catat mutasi ADJUSTMENT jika terdapat selisih
      await tx.ingredient.update({
        where: { id: ing.id },
        data: { currentStock: physicalStock },
      });

      if (difference !== 0) {
        await tx.stockMovement.create({
          data: {
            ingredientId: ing.id,
            type: MOVEMENT_TYPES.ADJUSTMENT,
            quantity: difference,
            shiftId: shift.id,
            note: `Penyesuaian tutup Shift ${shift.shiftNumber} (fisik ${physicalStock}, sistem ${expectedStock})`,
            createdById: userId,
          },
        });
      }
    }

    // Agregasi ulang total pesanan & omzet shift dari transaksi COMPLETED
    const completedOrders = await tx.order.findMany({
      where: {
        shiftId: shift.id,
        status: ORDER_STATUS.COMPLETED,
      },
      select: { totalAmount: true },
    });

    const totalOrders = completedOrders.length;
    const totalRevenue = completedOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    const closedShift = await tx.shift.update({
      where: { id: shift.id },
      data: {
        status: SHIFT_STATUS.CLOSED,
        closedById: userId,
        closedAt: new Date(),
        totalRevenue,
        totalOrders,
      },
      include: {
        openedBy: {
          select: { name: true },
        },
        stockCounts: {
          include: {
            ingredient: {
              select: { name: true, unit: true },
            },
          },
          orderBy: { ingredientId: 'asc' },
        },
      },
    });

    let dailyRecap = null;
    if (closedShift.shiftNumber === 3) {
      dailyRecap = await generateDailyRecap(closedShift.date, tx);
    }

    return {
      shift: formatShift(closedShift, { includeStockCounts: true }),
      dailyRecap,
    };
  });

  return result;
}