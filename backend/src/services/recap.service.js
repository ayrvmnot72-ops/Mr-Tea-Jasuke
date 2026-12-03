import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import { CHANNELS, ORDER_STATUS, PAYMENT_METHODS } from '../utils/constants.js';
import { getJakartaDateString } from '../utils/date.js';

function normalizeDateOnly(dateInput) {
  if (dateInput instanceof Date) {
    const str = dateInput.toISOString().slice(0, 10);
    return {
      dateObj: new Date(`${str}T00:00:00.000Z`),
      dateStr: str,
    };
  }
  return {
    dateObj: new Date(`${dateInput}T00:00:00.000Z`),
    dateStr: dateInput,
  };
}

export function formatDailyRecap(recap) {
  if (!recap) return null;

  return {
    id: recap.id,
    date: recap.date instanceof Date ? recap.date.toISOString().slice(0, 10) : recap.date,
    totalRevenue: recap.totalRevenue,
    totalOrders: recap.totalOrders,
    revenueByChannel: recap.revenueByChannel,
    revenueByShift: recap.revenueByShift,
    revenueByPayment: recap.revenueByPayment,
    shopeeFee: recap.shopeeFee ?? null,
    topMenu: recap.topMenu,
    totalStockDifference: Number(recap.totalStockDifference),
    forecastSummary: recap.forecastSummary ?? null,
    dataSource: recap.dataSource,
    generatedAt: recap.generatedAt,
    updatedAt: recap.updatedAt,
  };
}

export async function generateDailyRecap(dateInput, tx = prisma) {
  const { dateObj } = normalizeDateOnly(dateInput);

  const shifts = await tx.shift.findMany({
    where: { date: dateObj },
    include: {
      stockCounts: true,
    },
    orderBy: { shiftNumber: 'asc' },
  });

  const shiftIds = shifts.map((s) => s.id);

  const orders = shiftIds.length
    ? await tx.order.findMany({
        where: {
          shiftId: { in: shiftIds },
          status: ORDER_STATUS.COMPLETED,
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
      })
    : [];

  let totalRevenue = 0;
  let totalOrders = 0;

  const revenueByShift = {
    '1': 0,
    '2': 0,
    '3': 0,
  };

  let totalStockDifference = 0;

  for (const shift of shifts) {
    totalRevenue += shift.totalRevenue;
    totalOrders += shift.totalOrders;

    const key = String(shift.shiftNumber);
    if (Object.prototype.hasOwnProperty.call(revenueByShift, key)) {
      revenueByShift[key] += shift.totalRevenue;
    }

    for (const sc of shift.stockCounts) {
      totalStockDifference += Number(sc.difference);
    }
  }

  const revenueByChannel = {
    [CHANNELS.STORE]: 0,
    [CHANNELS.SHOPEE_FOOD]: 0,
  };

  const revenueByPayment = {
    [PAYMENT_METHODS.CASH]: 0,
    [PAYMENT_METHODS.QRIS]: 0,
  };

  const menuAggregationMap = new Map();

  for (const order of orders) {
    if (Object.prototype.hasOwnProperty.call(revenueByChannel, order.channel)) {
      revenueByChannel[order.channel] += order.totalAmount;
    }

    if (Object.prototype.hasOwnProperty.call(revenueByPayment, order.paymentMethod)) {
      revenueByPayment[order.paymentMethod] += order.totalAmount;
    }

    for (const item of order.items) {
      const existing = menuAggregationMap.get(item.menuItemId) ?? {
        menuItemId: item.menuItemId,
        name: item.menuItem?.name ?? `Menu #${item.menuItemId}`,
        totalQty: 0,
        totalRevenue: 0,
      };

      existing.totalQty += item.quantity;
      existing.totalRevenue += item.subtotal;
      menuAggregationMap.set(item.menuItemId, existing);
    }
  }

  const topMenu = [...menuAggregationMap.values()].sort((a, b) => {
    if (b.totalQty !== a.totalQty) return b.totalQty - a.totalQty;
    return b.totalRevenue - a.totalRevenue;
  });

  const roundedStockDifference = Number(totalStockDifference.toFixed(2));

  const savedRecap = await tx.dailyRecap.upsert({
    where: { date: dateObj },
    update: {
      totalRevenue,
      totalOrders,
      revenueByChannel,
      revenueByShift,
      revenueByPayment,
      topMenu,
      totalStockDifference: roundedStockDifference,
    },
    create: {
      date: dateObj,
      totalRevenue,
      totalOrders,
      revenueByChannel,
      revenueByShift,
      revenueByPayment,
      shopeeFee: null,
      topMenu,
      totalStockDifference: roundedStockDifference,
    },
  });

  return formatDailyRecap(savedRecap);
}

export async function listRecaps({ startDate, endDate } = {}) {
  const where = {};

  if (startDate || endDate) {
    where.date = {};
    if (startDate) {
      where.date.gte = new Date(`${startDate}T00:00:00.000Z`);
    }
    if (endDate) {
      where.date.lte = new Date(`${endDate}T00:00:00.000Z`);
    }
  }

  const recaps = await prisma.dailyRecap.findMany({
    where,
    orderBy: { date: 'desc' },
  });

  return recaps.map(formatDailyRecap);
}

export async function getRecapByDate(dateStr = getJakartaDateString()) {
  const dateObj = new Date(`${dateStr}T00:00:00.000Z`);
  const recap = await prisma.dailyRecap.findUnique({
    where: { date: dateObj },
  });

  if (!recap) {
    throw ApiError.notFound(`Rekap harian untuk tanggal ${dateStr} tidak ditemukan`);
  }

  return formatDailyRecap(recap);
}