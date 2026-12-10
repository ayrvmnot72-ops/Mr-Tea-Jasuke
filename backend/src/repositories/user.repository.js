import prisma from '../config/prisma.js';

export const findByUsername = (username, tx = prisma) =>
  tx.user.findUnique({
    where: { username },
  });

export const findById = (id, tx = prisma) =>
  tx.user.findUnique({
    where: { id },
  });

export const findAll = () => prisma.user.findMany({
  select: { id: true, name: true, username: true, role: true, isActive: true, createdAt: true },
  orderBy: { id: 'asc' },
});

export const create = (data) => prisma.user.create({ data });

export const updateById = (id, data) => prisma.user.update({ where: { id }, data });
