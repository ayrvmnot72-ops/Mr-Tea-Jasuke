import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import { formatIngredient } from './ingredient.service.js';

async function generateNextMenuCode() {
  const latest = await prisma.menuItem.findFirst({
    orderBy: { id: 'desc' },
    select: { id: true },
  });
  const nextNum = (latest?.id ?? 0) + 1;
  return `MNU-${String(nextNum).padStart(2, '0')}`;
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

  return prisma.menuItem.findMany({
    where,
    orderBy: { id: 'asc' },
  });
}

export async function createMenuItem(payload) {
  const code = payload.code || (await generateNextMenuCode());

  return prisma.menuItem.create({
    data: {
      code,
      name: payload.name,
      category: payload.category,
      price: payload.price,
      priceSource: payload.priceSource,
      recipeSource: payload.recipeSource,
      isActive: true,
    },
  });
}

export async function updateMenuItem(id, payload) {
  const existing = await prisma.menuItem.findUnique({ where: { id } });
  if (!existing) {
    throw ApiError.notFound('Menu tidak ditemukan');
  }

  return prisma.menuItem.update({
    where: { id },
    data: payload,
  });
}

export async function deactivateMenuItem(id) {
  const existing = await prisma.menuItem.findUnique({ where: { id } });
  if (!existing) {
    throw ApiError.notFound('Menu tidak ditemukan');
  }

  return prisma.menuItem.update({
    where: { id },
    data: { isActive: false },
  });
}

export async function getMenuRecipes(menuItemId) {
  const menu = await prisma.menuItem.findUnique({ where: { id: menuItemId } });
  if (!menu) {
    throw ApiError.notFound('Menu tidak ditemukan');
  }

  const recipes = await prisma.recipe.findMany({
    where: { menuItemId },
    include: { ingredient: true },
    orderBy: { id: 'asc' },
  });

  return recipes.map(formatRecipeItem);
}

export async function replaceMenuRecipes(menuItemId, recipesInput) {
  const menu = await prisma.menuItem.findUnique({ where: { id: menuItemId } });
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
    const validIngredients = await prisma.ingredient.findMany({
      where: { id: { in: uniqueIds }, isActive: true },
      select: { id: true },
    });

    if (validIngredients.length !== uniqueIds.length) {
      throw ApiError.badRequest('Validasi input gagal', [
        {
          field: 'recipes',
          message: 'Terdapat ingredientId yang tidak ditemukan atau tidak aktif',
        },
      ]);
    }
  }

  const updatedRecipes = await prisma.$transaction(async (tx) => {
    await tx.recipe.deleteMany({ where: { menuItemId } });

    if (recipesInput.length > 0) {
      await tx.recipe.createMany({
        data: recipesInput.map((item) => ({
          menuItemId,
          ingredientId: item.ingredientId,
          quantity: item.quantity,
        })),
      });
    }

    return tx.recipe.findMany({
      where: { menuItemId },
      include: { ingredient: true },
      orderBy: { id: 'asc' },
    });
  });

  return updatedRecipes.map(formatRecipeItem);
}