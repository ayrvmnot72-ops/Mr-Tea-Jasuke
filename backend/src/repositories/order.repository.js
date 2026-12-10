import prisma from '../config/prisma.js';

const ORDER_WITH_ITEMS_INCLUDE = {
  items: {
    include: {
      menuItem: {
        select: { name: true },
      },
    },
    orderBy: { id: 'asc' },
  },
};

export const createWithItems = (data, tx = prisma) =>
  tx.order.create({
    data,
    include: ORDER_WITH_ITEMS_INCLUDE,
  });

export const findById = (id, tx = prisma) =>
  tx.order.findUnique({
    where: { id },
    include: ORDER_WITH_ITEMS_INCLUDE,
  });

export const findPaginated = async (where, { skip, take }) => {
  const [total, orders] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: ORDER_WITH_ITEMS_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
    }),
  ]);

  return { total, orders };
};

export const runInTransaction = (callback) => prisma.$transaction(callback);

export const findCompletedAmountsByShiftId = (shiftId, tx = prisma) =>
  tx.order.findMany({
    where: {
      shiftId,
      status: 'COMPLETED',
    },
    select: { totalAmount: true },
  });

export const findCompletedWithItemsByShiftIds = (shiftIds, tx = prisma) =>
  tx.order.findMany({
    where: {
      shiftId: { in: shiftIds },
      status: 'COMPLETED',
    },
    include: {
      items: {
        include: {
          menuItem: {
            select: { id: true, name: true },
          },
        },
      },
    },
  });

export const findCompletedChannelsInRange = (start, end, tx = prisma) =>
  tx.order.findMany({
    where: {
      status: 'COMPLETED',
      createdAt: { gte: start, lte: end },
    },
    select: {
      channel: true,
      createdAt: true,
      items: {
        select: { quantity: true },
      },
    },
  });

export const findCompletedSummaryInRange = (start, end, tx = prisma) =>
  tx.order.findMany({
    where: {
      status: 'COMPLETED',
      createdAt: { gte: start, lte: end },
    },
    select: {
      totalAmount: true,
      items: {
        select: {
          quantity: true,
          menuItem: {
            select: { name: true },
          },
        },
      },
    },
  });

export const findByIdWithRecipes = (id, tx = prisma) =>
  tx.order.findUnique({
    where: { id },
    include: {
      shift: true,
      items: {
        include: {
          menuItem: {
            include: {
              recipes: true,
            },
          },
        },
        orderBy: { id: 'asc' },
      },
    },
  });

export const markCancelledIfCompleted = async (id, { userId, reason }, tx = prisma) => {
  const { count } = await tx.order.updateMany({
    where: { id, status: 'COMPLETED' },
    data: { status: 'CANCELLED', cancelledAt: new Date(), cancelledById: userId, cancelReason: reason },
  });
  if (count === 0) return null;
  return tx.order.findUnique({ where: { id }, include: ORDER_WITH_ITEMS_INCLUDE });
};
