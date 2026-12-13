import prisma from '../config/prisma.js';

export const findAll = (where, tx = prisma) =>
  tx.menuItem.findMany({
    where,
    orderBy: { id: 'asc' },
  });

export const findById = (id, tx = prisma) =>
  tx.menuItem.findUnique({
    where: { id },
  });

export const create = (data, tx = prisma) =>
  tx.menuItem.create({
    data,
  });

export const updateById = (id, data, tx = prisma) =>
  tx.menuItem.update({
    where: { id },
    data,
  });

export const findRecipesByMenuId = (menuItemId, tx = prisma) =>
  tx.recipe.findMany({
    where: { menuItemId },
    include: { ingredient: true },
    orderBy: { id: 'asc' },
  });

export const replaceRecipes = async (menuItemId, items) => {
  return prisma.$transaction(async (tx) => {
    await tx.recipe.deleteMany({ where: { menuItemId } });

    if (items.length > 0) {
      await tx.recipe.createMany({
        data: items.map((item) => ({
          menuItemId,
          ingredientId: item.ingredientId,
          quantity: item.quantity,
        })),
      });
    }

    return findRecipesByMenuId(menuItemId, tx);
  });
};
export const findActiveWithRecipesByIds = (ids, tx = prisma) =>
  tx.menuItem.findMany({
    where: {
      id: { in: ids },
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
