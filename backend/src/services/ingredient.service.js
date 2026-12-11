import ApiError from '../utils/ApiError.js';
import { STOCK_STATUS } from '../utils/constants.js';
import * as ingredientRepository from '../repositories/ingredient.repository.js';
import { randomInt } from 'node:crypto';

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
  return `BHN-${String(randomInt(100000, 1000000))}`;
}

export async function listIngredients() {
  const rows = await ingredientRepository.findAllActive();
  return rows.map(formatIngredient);
}

export async function createIngredient(payload) {
  const code = payload.code || (await generateNextIngredientCode());
  const defaultOpeningStock = payload.defaultOpeningStock ?? payload.currentStock;

  const created = await ingredientRepository.create({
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
  });

  return formatIngredient(created);
}

export async function updateIngredient(id, payload) {
  const existing = await ingredientRepository.findById(id);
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

  const updated = await ingredientRepository.updateById(id, payload);
  return formatIngredient(updated);
}

export async function deactivateIngredient(id) {
  const existing = await ingredientRepository.findById(id);
  if (!existing || !existing.isActive) {
    throw ApiError.notFound('Bahan baku tidak ditemukan');
  }

  const deactivated = await ingredientRepository.updateById(id, { isActive: false });
  return formatIngredient(deactivated);
}
