import ApiError from '../utils/ApiError.js';
import { formatIngredient } from './ingredient.service.js';
import * as menuRepository from '../repositories/menu.repository.js';
import * as ingredientRepository from '../repositories/ingredient.repository.js';
import { randomInt } from 'node:crypto';

async function generateNextMenuCode() {
  return `MNU-${String(randomInt(100000, 1000000))}`;
}

function formatRecipeItem(recipe) {
  return {
    id: recipe.id,
    menuItemId: recipe.menuItemId,
    ingredientId: recipe.ingredientId,
    quantity: Number(recipe.quantity),
    ingredient: recipe.ingredient ? formatIngredient(recipe.ingredient) : undefined,
  };
}

export async function listMenuItems({ includeInactive = false, category, search } = {}) {
  const where = {
    ...(includeInactive ? {} : { isActive: true }),
    ...(category ? { category } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  return menuRepository.findAll(where);
}

export async function createMenuItem(payload) {
  const code = payload.code || (await generateNextMenuCode());

  return menuRepository.create({
    code,
    name: payload.name,
    category: payload.category,
    price: payload.price,
    priceSource: payload.priceSource,
    recipeSource: payload.recipeSource,
    isActive: true,
  });
}

export async function updateMenuItem(id, payload) {
  const existing = await menuRepository.findById(id);
  if (!existing) {
    throw ApiError.notFound('Menu tidak ditemukan');
  }

  return menuRepository.updateById(id, payload);
}

export async function deactivateMenuItem(id) {
  const existing = await menuRepository.findById(id);
  if (!existing) {
    throw ApiError.notFound('Menu tidak ditemukan');
  }

  return menuRepository.updateById(id, { isActive: false });
}

export async function getMenuRecipes(menuItemId) {
  const menu = await menuRepository.findById(menuItemId);
  if (!menu) {
    throw ApiError.notFound('Menu tidak ditemukan');
  }

  const recipes = await menuRepository.findRecipesByMenuId(menuItemId);
  return recipes.map(formatRecipeItem);
}

export async function replaceMenuRecipes(menuItemId, recipesInput) {
  const menu = await menuRepository.findById(menuItemId);
  if (!menu) {
    throw ApiError.notFound('Menu tidak ditemukan');
  }

  // Pastikan tidak ada ingredientId duplikat di array input
  const uniqueIds = [...new Set(recipesInput.map((r) => r.ingredientId))];
  if (uniqueIds.length !== recipesInput.length) {
    throw ApiError.badRequest('Validasi input gagal', [
      {
        field: 'recipes',
        message: 'Tidak boleh ada ingredientId yang duplikat dalam satu resep',
      },
    ]);
  }

  // Pastikan semua ingredientId valid dan aktif
  if (uniqueIds.length > 0) {
    const validIngredients = await ingredientRepository.findActiveByIds(uniqueIds);

    if (validIngredients.length !== uniqueIds.length) {
      throw ApiError.badRequest('Validasi input gagal', [
        {
          field: 'recipes',
          message: 'Terdapat ingredientId yang tidak ditemukan atau tidak aktif',
        },
      ]);
    }
  }

  const updatedRecipes = await menuRepository.replaceRecipes(menuItemId, recipesInput);
  return updatedRecipes.map(formatRecipeItem);
}
