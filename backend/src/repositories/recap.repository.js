import prisma from '../config/prisma.js';

export const upsertByDate = (dateObj, { updateData, createData }, tx = prisma) =>
  tx.dailyRecap.upsert({
    where: { date: dateObj },
    update: updateData,
    create: createData,
  });

export const findAll = (where, tx = prisma) =>
  tx.dailyRecap.findMany({
    where,
    orderBy: { date: 'desc' },
  });

export const findByDate = (dateObj, tx = prisma) =>
  tx.dailyRecap.findUnique({
    where: { date: dateObj },
  });