import crypto from 'crypto';
import prisma from '../config/prisma.js';
import { requestChat } from '../integrations/aiClient.js';
import { getJakartaDateString, getJakartaDayRange } from '../utils/date.js';
import {
  INFERENCE_TYPES,
  ORDER_STATUS,
  STOCK_STATUS,
} from '../utils/constants.js';

function computeStockStatus(currentStock, minStock, criticalStock) {
  const current = Number(currentStock);
  const min = Number(minStock);
  const critical = Number(criticalStock);

  if (current <= critical) return STOCK_STATUS.KRITIS;
  if (current <= min) return STOCK_STATUS.WASPADA;
  return STOCK_STATUS.AMAN;
}

/**
 * Menyusun objek ChatContext real-time dari database sesuai kontrak ai-service.yaml.
 */
async function buildChatContext() {
  const todayStr = getJakartaDateString(new Date());
  const { start, end } = getJakartaDayRange(todayStr);

  const [ingredients, todayOrders] = await Promise.all([
    prisma.ingredient.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    }),
    prisma.order.findMany({
      where: {
        status: ORDER_STATUS.COMPLETED,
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
    }),
  ]);

  const stock = ingredients.map((ing) => ({
    code: ing.code,
    name: ing.name,
    unit: ing.unit,
    currentStock: Number(ing.currentStock),
    minStock: Number(ing.minStock),
    criticalStock: Number(ing.criticalStock),
    status: computeStockStatus(ing.currentStock, ing.minStock, ing.criticalStock),
  }));

  let todayRevenue = 0;
  const menuQtyMap = new Map();

  for (const order of todayOrders) {
    todayRevenue += order.totalAmount;
    for (const item of order.items) {
      const menuName = item.menuItem?.name || 'Menu';
      menuQtyMap.set(menuName, (menuQtyMap.get(menuName) || 0) + item.quantity);
    }
  }

  const topMenu = Array.from(menuQtyMap.entries())
    .map(([name, totalQty]) => ({ name, totalQty }))
    .sort((a, b) => b.totalQty - a.totalQty)
    .slice(0, 5);

  return {
    asOf: new Date().toISOString(),
    stock,
    todayRevenue,
    todayOrders: todayOrders.length,
    topMenu,
  };
}

/**
 * Mengambil maksimal 6 giliran terakhir (3 pasang user+assistant) dari InferenceLog.
 */
async function getRecentSessionTurns(sessionId) {
  const recentLogs = await prisma.inferenceLog.findMany({
    where: {
      type: INFERENCE_TYPES.CHAT,
      sessionId,
      status: 'SUCCESS',
    },
    orderBy: { createdAt: 'desc' },
    take: 3,
    select: {
      requestPayload: true,
      responsePayload: true,
    },
  });

  const turns = [];
  for (const log of recentLogs.reverse()) {
    const userMsg = log.requestPayload?.message;
    const assistantMsg = log.responsePayload?.answer;
    if (userMsg) {
      turns.push({ role: 'user', content: userMsg });
    }
    if (assistantMsg) {
      turns.push({ role: 'assistant', content: assistantMsg });
    }
  }

  return turns.slice(-6);
}

/**
 * Meneruskan pesan chat ke FastAPI dengan context & history, lalu menyimpan InferenceLog.
 */
export async function sendChatMessage({ userId, message, sessionId }) {
  const activeSessionId = sessionId || `sess-${crypto.randomUUID()}`;
  const [history, context] = await Promise.all([
    getRecentSessionTurns(activeSessionId),
    buildChatContext(),
  ]);

  const requestPayload = {
    message,
    sessionId: activeSessionId,
    history,
    context,
  };

  try {
    const { data: aiResponse, latencyMs } = await requestChat(requestPayload);

    const log = await prisma.inferenceLog.create({
      data: {
        type: INFERENCE_TYPES.CHAT,
        sessionId: activeSessionId,
        userId,
        requestPayload,
        responsePayload: aiResponse,
        modelName: aiResponse.provider || 'GEMINI',
        latencyMs,
        status: 'SUCCESS',
      },
    });

    return {
      sessionId: activeSessionId,
      answer: aiResponse.answer,
      intent: aiResponse.intent ?? null,
      refused: Boolean(aiResponse.refused),
      sources: Array.isArray(aiResponse.sources) ? aiResponse.sources : [],
      provider: aiResponse.provider || 'GEMINI',
      latencyMs,
      inferenceLogId: log.id,
    };
  } catch (err) {
    await prisma.inferenceLog.create({
      data: {
        type: INFERENCE_TYPES.CHAT,
        sessionId: activeSessionId,
        userId,
        requestPayload,
        responsePayload: {},
        modelName: 'GEMINI',
        latencyMs: err.latencyMs || 0,
        status: 'FAILED',
        errorMessage: err.upstreamDetail || err.message,
      },
    });

    throw err;
  }
}

/**
 * Mengambil riwayat percakapan chat dari InferenceLog.
 */
export async function getChatHistory({ userId, sessionId, page = 1, limit = 20 }) {
  const skip = (page - 1) * limit;
  const where = {
    type: INFERENCE_TYPES.CHAT,
    userId,
    ...(sessionId ? { sessionId } : {}),
  };

  const [total, logs] = await Promise.all([
    prisma.inferenceLog.count({ where }),
    prisma.inferenceLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      select: {
        id: true,
        sessionId: true,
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

  const items = logs.map((log) => ({
    id: log.id,
    sessionId: log.sessionId,
    question: log.requestPayload?.message ?? null,
    answer: log.responsePayload?.answer ?? null,
    intent: log.responsePayload?.intent ?? null,
    refused: Boolean(log.responsePayload?.refused),
    sources: log.responsePayload?.sources ?? [],
    provider: log.modelName,
    latencyMs: log.latencyMs,
    status: log.status,
    errorMessage: log.errorMessage,
    createdAt: log.createdAt,
  }));

  return {
    items,
    pagination: {
      page,
      limit,
      total,
    },
  };
}