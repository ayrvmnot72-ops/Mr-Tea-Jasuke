import prisma from '../config/prisma.js';

export const createMovement = (data, includeIngredient = false, tx = prisma) =>
  tx.stockMovement.create({
    data,
    ...(includeIngredient
      ? {
          include: {
            ingredient: {
              select: { name: true },
            },
          },
        }
      : {}),
  });

export const findMovements = async (where, { skip, take }) => {
  const [total, movements] = await prisma.$transaction([
    prisma.stockMovement.count({ where }),
    prisma.stockMovement.findMany({
      where,
      include: { ingredient: { select: { name: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
    }),
  ]);
  return { total, movements };
};

export const runInTransaction = (callback) => prisma.$transaction(callback);

export const findMovementsByShiftId = (shiftId, tx = prisma) =>
  tx.stockMovement.findMany({
    where: { shiftId },
  });

export const findSaleMovementsInRange = (start, end, tx = prisma) =>
  tx.stockMovement.findMany({
    where: {
      type: 'SALE',
      order: { status: 'COMPLETED' },
      createdAt: { gte: start, lte: end },
    },
    select: {
      ingredientId: true,
      quantity: true,
      createdAt: true,
    },
  });

// Mutasi SALE milik satu order, dipakai untuk memulihkan stok persis sebesar yang dipotong saat order dibuat
export const findSaleMovementsByOrderId = (orderId, tx = prisma) =>
  tx.stockMovement.findMany({
    where: { orderId, type: 'SALE' },
    orderBy: { ingredientId: 'asc' },
  });
