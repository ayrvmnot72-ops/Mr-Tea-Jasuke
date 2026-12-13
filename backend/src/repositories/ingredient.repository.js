import prisma from '../config/prisma.js';

export const findAllActive = (tx = prisma) =>
  tx.ingredient.findMany({
    where: { isActive: true },
    orderBy: { id: 'asc' },
  });

export const findActiveByIds = (ids, tx = prisma) =>
  tx.ingredient.findMany({
    where: { id: { in: ids }, isActive: true },
    select: { id: true },
  });

export const findFullActiveByIds = (ids, tx = prisma) =>
  tx.ingredient.findMany({
    where: { id: { in: ids }, isActive: true },
  });

export const findByIds = (ids, tx = prisma) =>
  tx.ingredient.findMany({
    where: { id: { in: ids } },
  });

export const findById = (id, tx = prisma) =>
  tx.ingredient.findUnique({
    where: { id },
  });

export const create = (data, tx = prisma) =>
  tx.ingredient.create({
    data,
  });

export const updateById = (id, data, tx = prisma) =>
  tx.ingredient.update({
    where: { id },
    data,
  });

export const decrementStock = (id, amount, tx = prisma) =>
  tx.ingredient.update({
    where: { id },
    data: {
      currentStock: {
        decrement: amount,
      },
    },
  });

// Atomik: hanya berhasil jika stok masih cukup saat UPDATE dieksekusi (aman dari race)
export const decrementStockIfEnough = async (id, amount, tx = prisma) => {
  const { count } = await tx.ingredient.updateMany({
    where: { id, currentStock: { gte: amount } },
    data: { currentStock: { decrement: amount } },
  });
  return count === 1;
};

export const incrementStock = (id, amount, tx = prisma) =>
  tx.ingredient.update({
    where: { id },
    data: {
      currentStock: {
        increment: amount,
      },
    },
  });
