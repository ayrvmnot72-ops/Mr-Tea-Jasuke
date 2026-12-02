import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import { ERROR_CODES, MOVEMENT_TYPES } from '../utils/constants.js';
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