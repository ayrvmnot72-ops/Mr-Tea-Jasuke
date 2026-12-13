import prisma from '../config/prisma.js';
import env from '../config/env.js';
import { requestStockRisk } from '../integrations/aiClient.js';
import ApiError from '../utils/ApiError.js';
import { buildForecastPayload } from './forecast.service.js';
import { ERROR_CODES, MOVEMENT_TYPES, ORDER_STATUS, STOCK_STATUS } from '../utils/constants.js';
import { getJakartaDayRange } from '../utils/date.js';
import { formatIngredient } from './ingredient.service.js';

export function formatLowStockItem(ingredient) {
  const formatted = formatIngredient(ingredient);
  return {
    id: formatted.id,
    code: formatted.code,
    name: formatted.name,
    unit: formatted.unit,
    currentStock: formatted.currentStock,
    minStock: formatted.minStock,
    criticalStock: formatted.criticalStock,
    status: formatted.status,
  };
}

export function formatStockMovement(movement) {
  return {
    id: movement.id,
    ingredientId: movement.ingredientId,
    ingredientName: movement.ingredient?.name ?? null,
    type: movement.type,
    quantity: Number(movement.quantity),
    orderId: movement.orderId ?? null,
    shiftId: movement.shiftId ?? null,
    note: movement.note ?? null,
    createdById: movement.createdById,
    createdAt: movement.createdAt,
  };
}

export async function getStockStatus() {
  const rows = await prisma.ingredient.findMany({
    where: { isActive: true },
    orderBy: { id: 'asc' },
  });
  return rows.map(formatIngredient);
}

export async function getLowStockItems() {
  const rows = await prisma.ingredient.findMany({
    where: { isActive: true },
    orderBy: { id: 'asc' },
  });

  return rows.map(formatIngredient).filter((item) => item.isLow).map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    unit: item.unit,
    currentStock: item.currentStock,
    minStock: item.minStock,
    criticalStock: item.criticalStock,
    status: item.status,
  }));
}

export async function recordIncomingStock({ items, userId }) {
  const openShift = await prisma.shift.findFirst({
    where: { status: 'OPEN' },
    orderBy: { openedAt: 'desc' },
  });

  if (!openShift) {
    throw ApiError.conflict(
      'Tidak ada shift yang sedang OPEN. Buka shift terlebih dahulu sebelum mencatat barang masuk.',
      ERROR_CODES.SHIFT_NOT_OPEN
    );
  }

  const uniqueIngredientIds = [...new Set(items.map((item) => item.ingredientId))];
  const ingredients = await prisma.ingredient.findMany({
    where: {
      id: { in: uniqueIngredientIds },
      isActive: true,
    },
  });

  if (ingredients.length !== uniqueIngredientIds.length) {
    const foundIds = new Set(ingredients.map((ing) => ing.id));
    const missingIds = uniqueIngredientIds.filter((id) => !foundIds.has(id));
    throw ApiError.notFound(`Bahan baku tidak ditemukan atau tidak aktif: ID ${missingIds.join(', ')}`);
  }

  const createdMovements = await prisma.$transaction(async (tx) => {
    const results = [];

    for (const item of items) {
      await tx.ingredient.update({
        where: { id: item.ingredientId },
        data: {
          currentStock: {
            increment: item.quantity,
          },
        },
      });

      const movement = await tx.stockMovement.create({
        data: {
          ingredientId: item.ingredientId,
          type: MOVEMENT_TYPES.INCOMING,
          quantity: item.quantity,
          shiftId: openShift.id,
          note: item.note?.trim() ? item.note.trim() : null,
          createdById: userId,
        },
        include: {
          ingredient: {
            select: { name: true },
          },
        },
      });

      results.push(formatStockMovement(movement));
    }

    return results;
  });

  return createdMovements;
}

export async function listStockMovements({ ingredientId, date, type } = {}) {
  const where = {};

  if (ingredientId) {
    where.ingredientId = ingredientId;
  }

  if (type) {
    where.type = type;
  }

  if (date) {
    const { start, end } = getJakartaDayRange(date);
    where.createdAt = {
      gte: start,
      lte: end,
    };
  }

  const movements = await prisma.stockMovement.findMany({
    where,
    include: {
      ingredient: {
        select: { name: true },
      },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  return movements.map(formatStockMovement);
}

export async function listDailyStock({ date, ingredientId }) {
  const day = new Date(`${date}T00:00:00.000Z`);
  const { start, end } = getJakartaDayRange(date);
  const shifts = await prisma.shift.findMany({
    where: { date: day },
    include: {
      stockCounts: {
        include: { ingredient: true },
        orderBy: { ingredientId: 'asc' },
      },
    },
    orderBy: [{ shiftNumber: 'asc' }, { id: 'asc' }],
  });
  if (shifts.length === 0) return [];

  const ingredients = await prisma.ingredient.findMany({
    where: {
      isActive: true,
      ...(ingredientId ? { id: ingredientId } : {}),
    },
    orderBy: { id: 'asc' },
  });
  const shiftIds = shifts.map((shift) => shift.id);
  const movements = await prisma.stockMovement.findMany({
    where: {
      shiftId: { in: shiftIds },
      createdAt: { gte: start, lte: end },
      ...(ingredientId ? { ingredientId } : {}),
    },
  });

  const completedOrderIds = new Set(
    (await prisma.order.findMany({
      where: { shiftId: { in: shiftIds }, status: ORDER_STATUS.COMPLETED },
      select: { id: true },
    })).map((order) => order.id)
  );
  const movementTotals = new Map();
  for (const movement of movements) {
    const totals = movementTotals.get(movement.ingredientId) ?? { incoming: 0, used: 0, net: 0 };
    const quantity = Number(movement.quantity);
    totals.net += quantity;
    if (movement.type === MOVEMENT_TYPES.INCOMING) totals.incoming += quantity;
    if (
      movement.type === MOVEMENT_TYPES.SALE &&
      movement.orderId != null &&
      completedOrderIds.has(movement.orderId)
    ) totals.used += Math.abs(quantity);
    movementTotals.set(movement.ingredientId, totals);
  }

  const firstCounts = new Map();
  const lastCounts = new Map();
  for (const shift of shifts) {
    for (const count of shift.stockCounts) {
      if (!firstCounts.has(count.ingredientId)) firstCounts.set(count.ingredientId, count);
      lastCounts.set(count.ingredientId, { count, shift });
    }
  }

  // Stok fisik penutupan hari sebelumnya menjadi stok awal hari, bila tersedia.
  const previousClosedShift = await prisma.shift.findFirst({
    where: { status: 'CLOSED', date: { lt: day } },
    orderBy: [{ date: 'desc' }, { shiftNumber: 'desc' }, { id: 'desc' }],
    include: { stockCounts: true },
  });
  const previousPhysical = new Map(
    (previousClosedShift?.stockCounts ?? []).map((count) => [count.ingredientId, Number(count.physicalStock)])
  );

  return ingredients.map((ingredient) => {
    const totals = movementTotals.get(ingredient.id) ?? { incoming: 0, used: 0, net: 0 };
    const firstCount = firstCounts.get(ingredient.id);
    const lastEntry = lastCounts.get(ingredient.id);
    const openingStock = firstCount
      ? Number(firstCount.openingStock)
      : previousPhysical.get(ingredient.id) ?? Number((Number(ingredient.currentStock) - totals.net).toFixed(2));
    const closingStockSystem = Number((openingStock + totals.incoming - totals.used).toFixed(2));
    const closingStockPhysical = lastEntry?.shift.status === 'CLOSED'
      ? Number(lastEntry.count.physicalStock)
      : null;
    const difference = closingStockPhysical == null
      ? null
      : Number((closingStockPhysical - closingStockSystem).toFixed(2));
    const currentStock = closingStockPhysical ?? closingStockSystem;

    let status = STOCK_STATUS.AMAN;
    if (currentStock <= Number(ingredient.criticalStock)) status = STOCK_STATUS.KRITIS;
    else if (currentStock <= Number(ingredient.minStock)) status = STOCK_STATUS.WASPADA;

    return {
      date,
      ingredientId: ingredient.id,
      ingredientCode: ingredient.code,
      ingredientName: ingredient.name,
      unit: ingredient.unit,
      openingStock,
      incomingStock: Number(totals.incoming.toFixed(2)),
      usedStock: Number(totals.used.toFixed(2)),
      closingStockSystem,
      closingStockPhysical,
      difference,
      status,
      dataSource: ingredient.dataSource,
    };
  });
}

export async function getStockRisk() {
  if (!env.features.stockRiskModel) {
    throw new ApiError({
      statusCode: 404,
      message: 'Fitur prediksi risiko stok sedang dinonaktifkan',
      code: ERROR_CODES.FEATURE_DISABLED,
    });
  }

  const payload = await buildForecastPayload();
  const { data } = await requestStockRisk(payload);
  return data;
}
