import prisma from '../config/prisma.js';

export const create = (data, tx = prisma) =>
  tx.inferenceLog.create({
    data,
  });

export const findRecentSuccessfulBySession = (type, sessionId, userId, take = 3, tx = prisma) =>
  tx.inferenceLog.findMany({
    where: {
      type,
      sessionId,
      userId,
      status: 'SUCCESS',
    },
    orderBy: { createdAt: 'desc' },
    take,
    select: {
      requestPayload: true,
      responsePayload: true,
    },
  });

export const findPaginated = async (where, { skip, take, select }) => {
  const [total, logs] = await Promise.all([
    prisma.inferenceLog.count({ where }),
    prisma.inferenceLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
      select,
    }),
  ]);

  return { total, logs };
};