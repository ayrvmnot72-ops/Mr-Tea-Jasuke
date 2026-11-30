import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import { STOCK_STATUS } from '../utils/constants.js';

export function formatIngredient(ingredient) {
  const currentStock = Number(ingredient.currentStock);
  const defaultOpeningStock = Number(ingredient.defaultOpeningStock);
  const minStock = Number(ingredient.minStock);
  const criticalStock = Number(ingredient.criticalStock);

  let status = STOCK_STATUS.AMAN;
  if (currentStock <= criticalStock) {
    status = STOCK_STATUS.KRITIS;
  } else if (currentStock <= minStock) {
    status = STOCK_STATUS.WASPADA;
  }

  return {
    id: ingredient.id,
    code: ingredient.code,
    name: ingredient.name,
    category: ingredient.category,
    unit: ingredient.unit,
    currentStock,
    defaultOpeningStock,
    minStock,
    criticalStock,
    isLow: currentStock <= minStock,
    status,
    dataSource: ingredient.dataSource,
    createdAt: ingredient.createdAt,
    updatedAt: ingredient.updatedAt,
  };
}

async function generateNextIngredientCode() {
  const latest = await prisma.ingredient.findFirst({
    orderBy: { id: 'desc' },
    select: { id: true },
  });
  const nextNum = (latest?.id ?? 0) + 1;
  return `BHN-${String(nextNum).padStart(2, '0')}`;
}

export async function listIngredients() {
  const rows = await prisma.ingredient.findMany({
    where: { isActive: true },
    orderBy: { id: 'asc' },
  });
  return rows.map(formatIngredient);
}

export async function createIngredient(payload) {
  const code = payload.code || (await generateNextIngredientCode());
  const defaultOpeningStock = payload.defaultOpeningStock ?? payload.currentStock;

  const created = await prisma.ingredient.create({
    data: {
      code,
      name: payload.name,
      category: payload.category,
      unit: payload.unit,
      currentStock: payload.currentStock,
      defaultOpeningStock,
      minStock: payload.minStock,
      criticalStock: payload.criticalStock,
      dataSource: payload.dataSource,
      isActive: true,
    },
  });

  return formatIngredient(created);
}

export async function updateIngredient(id, payload) {
  const existing = await prisma.ingredient.findUnique({ where: { id } });
  if (!existing || !existing.isActive) {
    throw ApiError.notFound('Bahan baku tidak ditemukan');
  }

  const nextMinStock = payload.minStock ?? Number(existing.minStock);
  const nextCriticalStock = payload.criticalStock ?? Number(existing.criticalStock);

  if (nextCriticalStock > nextMinStock) {
    throw ApiError.badRequest('Validasi input gagal', [
      {
        field: 'criticalStock',
        message: 'criticalStock harus lebih kecil atau sama dengan minStock',
      },
    ]);
  }

  const updated = await prisma.ingredient.update({
    where: { id },
    data: payload,
  });

  return formatIngredient(updated);
}

export async function deactivateIngredient(id) {
  const existing = await prisma.ingredient.findUnique({ where: { id } });
  if (!existing || !existing.isActive) {
    throw ApiError.notFound('Bahan baku tidak ditemukan');
  }

  const deactivated = await prisma.ingredient.update({
    where: { id },
    data: { isActive: false },
  });

  return formatIngredient(deactivated);
}