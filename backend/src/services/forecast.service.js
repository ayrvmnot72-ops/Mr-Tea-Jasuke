import prisma from '../config/prisma.js';
import { requestForecast } from '../integrations/aiClient.js';
import { getJakartaDateString, getJakartaDayRange } from '../utils/date.js';
import {
  CHANNELS,
  INFERENCE_TYPES,
  MOVEMENT_TYPES,
  ORDER_STATUS,
} from '../utils/constants.js';

function addDaysToDateString(dateStr, days) {
  const base = new Date(`${dateStr}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

async function buildForecastPayload(historyDays = 14) {
  const activeIngredients = await prisma.ingredient.findMany({
    where: { isActive: true },
    orderBy: { id: 'asc' },
  });

  const todayStr = getJakartaDateString(new Date());
  const startDateStr = addDaysToDateString(todayStr, -(historyDays - 1));
  const { start } = getJakartaDayRange(startDateStr);
  const { end } = getJakartaDayRange(todayStr);

  // Ambil seluruh mutasi pemakaian (SALE) dan order COMPLETED dalam rentang waktu
  const [saleMovements, orders] = await Promise.all([
    prisma.stockMovement.findMany({
      where: {
        type: MOVEMENT_TYPES.SALE,
        createdAt: { gte: start, lte: end },
      },
      select: {
        ingredientId: true,
        quantity: true,
        createdAt: true,
      },
    }),
    prisma.order.findMany({
      where: {
        status: ORDER_STATUS.COMPLETED,
        createdAt: { gte: start, lte: end },
      },
      select: {
        channel: true,
        createdAt: true,
        items: {
          select: { quantity: true },
        },
      },
    }),
  ]);

  // Kelompokkan pemakaian bahan per tanggal WIB
  const usageByDate = new Map();
  for (const mov of saleMovements) {
    const dateKey = getJakartaDateString(mov.createdAt);
    if (!usageByDate.has(dateKey)) {
      usageByDate.set(dateKey, new Map());
    }
    const dayMap = usageByDate.get(dateKey);
    const used = Math.abs(Number(mov.quantity));
    dayMap.set(mov.ingredientId, (dayMap.get(mov.ingredientId) || 0) + used);
  }

  // Hitung porsi qty penjualan Shopee Food (shopeeShare) per tanggal WIB
  const channelQtyByDate = new Map();
  for (const order of orders) {
    const dateKey = getJakartaDateString(order.createdAt);
    if (!channelQtyByDate.has(dateKey)) {
      channelQtyByDate.set(dateKey, { totalQty: 0, shopeeQty: 0 });
    }
    const entry = channelQtyByDate.get(dateKey);
    const orderQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
    entry.totalQty += orderQty;
    if (order.channel === CHANNELS.SHOPEE_FOOD) {
      entry.shopeeQty += orderQty;
    }
  }

  // Susun array history urut tanggal
  const allDates = Array.from(
    new Set([...usageByDate.keys(), ...channelQtyByDate.keys()])
  ).sort();

  const history = allDates.map((dateStr) => {
    const dayUsageMap = usageByDate.get(dateStr) || new Map();
    const usage = activeIngredients.map((ing) => ({
      ingredientId: ing.id,
      usedStock: Number((dayUsageMap.get(ing.id) || 0).toFixed(2)),
    }));

    const ch = channelQtyByDate.get(dateStr);
    const shopeeShare =
      ch && ch.totalQty > 0
        ? Number((ch.shopeeQty / ch.totalQty).toFixed(4))
        : null;

    return {
      date: dateStr,
      usage,
      shopeeShare,
    };
  });

  // targetDate wajib H+1 dari tanggal terakhir pada history (atau besok WIB jika history kosong)
  const lastHistoryDate =
    history.length > 0 ? history[history.length - 1].date : todayStr;
  const targetDate = addDaysToDateString(lastHistoryDate, 1);

  const ingredients = activeIngredients.map((ing) => ({
    ingredientId: ing.id,
    ingredientCode: ing.code,
    currentStock: Number(ing.currentStock),
    minStock: Number(ing.minStock),
    criticalStock: Number(ing.criticalStock),
  }));

  return {
    targetDate,
    ingredients,
    history,
  };
}

export async function generateForecast({ userId, historyDays = 14 }) {
  const requestPayload = await buildForecastPayload(historyDays);

  try {
    const { data: aiResponse, latencyMs } = await requestForecast(requestPayload);

    const log = await prisma.inferenceLog.create({
      data: {
        type: INFERENCE_TYPES.FORECAST,
        userId,
        requestPayload,
        responsePayload: aiResponse,
        modelName: aiResponse.selectedModel || aiResponse.modelVersion || 'forecast-v1',
        latencyMs,
        status: 'SUCCESS',
      },
    });

    return {
      ...aiResponse,
      latencyMs,
      inferenceLogId: log.id,
    };
  } catch (err) {
    await prisma.inferenceLog.create({
      data: {
        type: INFERENCE_TYPES.FORECAST,
        userId,
        requestPayload,
        responsePayload: {},
        modelName: 'forecast-v1',
        latencyMs: err.latencyMs || 0,
        status: 'FAILED',
        errorMessage: err.upstreamDetail || err.message,
      },
    });

    throw err;
  }
}

export async function getForecastHistory({ page = 1, limit = 20 }) {
  const skip = (page - 1) * limit;

  const [total, logs] = await Promise.all([
    prisma.inferenceLog.count({
      where: { type: INFERENCE_TYPES.FORECAST },
    }),
    prisma.inferenceLog.findMany({
      where: { type: INFERENCE_TYPES.FORECAST },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      select: {
        id: true,
        userId: true,
        requestPayload: true,
        responsePayload: true,
        modelName: true,
        latencyMs: true,
        status: true,
        errorMessage: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    items: logs,
    pagination: {
      page,
      limit,
      total,
    },
  };
}