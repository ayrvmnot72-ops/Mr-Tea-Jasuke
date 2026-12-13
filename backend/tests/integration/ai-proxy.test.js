import { jest } from '@jest/globals';

// Mock aiClient sebelum mengimpor app agar tidak melakukan HTTP call keluar
const mockRequestForecast = jest.fn();
const mockRequestChat = jest.fn();
const mockCheckAiHealth = jest.fn();
const mockRequestStockRisk = jest.fn();

jest.unstable_mockModule('../../src/integrations/aiClient.js', () => ({
  callAiService: jest.fn(),
  checkAiHealth: mockCheckAiHealth,
  requestForecast: mockRequestForecast,
  requestChat: mockRequestChat,
  requestStockRisk: mockRequestStockRisk,
}));

const { default: request } = await import('supertest');
const { default: app } = await import('../../src/app.js');
const { default: prisma } = await import('../../src/config/prisma.js');
const { default: jwt } = await import('jsonwebtoken');
const { default: env } = await import('../../src/config/env.js');
const { default: ApiError } = await import('../../src/utils/ApiError.js');
const { ERROR_CODES } = await import('../../src/utils/constants.js');

describe('AI Proxy Integration (/api/v1/forecast & /api/v1/chat)', () => {
  let ownerToken;
  let employeeToken;
  let ownerId;

  beforeAll(async () => {
    const ownerUser = await prisma.user.findFirst({
      where: { role: 'OWNER', isActive: true },
    });
    const employeeUser = await prisma.user.findFirst({
      where: { role: 'EMPLOYEE', isActive: true },
    });

    ownerId = ownerUser.id;
    ownerToken = jwt.sign(
      { sub: ownerUser.id, username: ownerUser.username, role: ownerUser.role },
      env.jwtSecret,
      { expiresIn: '1h' }
    );
    employeeToken = jwt.sign(
      { sub: employeeUser.id, username: employeeUser.username, role: employeeUser.role },
      env.jwtSecret,
      { expiresIn: '1h' }
    );
  });
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await prisma.inferenceLog.deleteMany({
      where: { userId: ownerId },
    });
    await prisma.$disconnect();
  });

  describe('POST /api/v1/forecast & GET /api/v1/forecast/history', () => {
    it('harus menolak akses EMPLOYEE dengan 403 Forbidden', async () => {
      const res = await request(app)
        .post('/api/v1/forecast')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ historyDays: 14 });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('harus mengembalikan hasil prediksi dari FastAPI dan mencatat InferenceLog', async () => {
      mockRequestForecast.mockResolvedValueOnce({
        latencyMs: 320,
        data: {
          targetDate: '2026-12-04',
          warnings: [],
          modelVersion: 'v1',
          selectedModel: 'ridge_lag_dow_channel',
          metrics: {
            name: 'ridge_lag_dow_channel',
            type: 'MODEL',
            features: ['lag_1', 'lag_7', 'day_of_week', 'channel'],
            mae: 12.4,
            rmse: 18.1,
          },
          modelComparison: [],
          predictions: [
            {
              ingredientId: 1,
              ingredientCode: 'BHN-01',
              ingredientName: 'Daun Teh',
              unit: 'gram',
              predictedQty: 2500.0,
              currentStock: 2000.0,
              minStock: 800.0,
              recommendedRestock: 1300.0,
            },
          ],
        },
      });

      const res = await request(app)
        .post('/api/v1/forecast')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ historyDays: 14 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.selectedModel).toBe('ridge_lag_dow_channel');
      expect(res.body.data.predictions).toHaveLength(1);
      expect(res.body.data.inferenceLogId).toBeDefined();

      // Pastikan payload yang dikirim ke FastAPI sesuai kontrak ai-service.yaml
      expect(mockRequestForecast).toHaveBeenCalledTimes(1);
      const sentPayload = mockRequestForecast.mock.calls[0][0];
      expect(sentPayload).toHaveProperty('targetDate');
      expect(Array.isArray(sentPayload.ingredients)).toBe(true);
      expect(Array.isArray(sentPayload.history)).toBe(true);

      // Cek endpoint riwayat forecast
      const historyRes = await request(app)
        .get('/api/v1/forecast/history')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.items.length).toBeGreaterThanOrEqual(1);
    });

    it('harus mengembalikan 503 AI_UNAVAILABLE saat FastAPI gagal dijangkau', async () => {
      const err = new ApiError({
        statusCode: 503,
        message: 'Layanan AI sedang tidak tersedia, silakan coba beberapa saat lagi',
        code: ERROR_CODES.AI_UNAVAILABLE,
      });
      err.latencyMs = 1500;
      err.upstreamDetail = 'connect ECONNREFUSED';
      mockRequestForecast.mockRejectedValueOnce(err);

      const res = await request(app)
        .post('/api/v1/forecast')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ historyDays: 7 });

      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.code).toBe('AI_UNAVAILABLE');
    });
  });

  describe('GET /api/v1/stock/risk', () => {
    it('mengembalikan 404 saat fitur prediksi risiko dinonaktifkan', async () => {
      const previousFlag = env.features.stockRiskModel;
      env.features.stockRiskModel = false;

      try {
        const res = await request(app)
          .get('/api/v1/stock/risk')
          .set('Authorization', `Bearer ${ownerToken}`);

        expect(res.status).toBe(404);
        expect(res.body.code).toBe(ERROR_CODES.FEATURE_DISABLED);
        expect(mockRequestStockRisk).not.toHaveBeenCalled();
      } finally {
        env.features.stockRiskModel = previousFlag;
      }
    });

    it('meneruskan payload stok ke FastAPI dan mencatat hasil risiko', async () => {
      const previousFlag = env.features.stockRiskModel;
      env.features.stockRiskModel = true;
      const riskItems = [
        {
          ingredientId: 1,
          ingredientCode: 'BHN-01',
          ingredientName: 'Daun Teh',
          currentStock: 2000,
          riskLevel: 'WASPADA',
          probability: 0.82,
          modelVersion: 'risk-v1',
        },
      ];
      mockRequestStockRisk.mockResolvedValueOnce({
        latencyMs: 320,
        data: riskItems,
      });

      try {
        const res = await request(app)
          .get('/api/v1/stock/risk')
          .set('Authorization', `Bearer ${ownerToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toEqual(riskItems);

        const sentPayload = mockRequestStockRisk.mock.calls[0][0];
        expect(sentPayload).toHaveProperty('targetDate');
        expect(Array.isArray(sentPayload.ingredients)).toBe(true);
        expect(Array.isArray(sentPayload.history)).toBe(true);

        const log = await prisma.inferenceLog.findFirst({
          where: { userId: ownerId, type: 'STOCK_RISK' },
          orderBy: { createdAt: 'desc' },
        });
        expect(log.status).toBe('SUCCESS');
        expect(log.responsePayload).toEqual(riskItems);
      } finally {
        env.features.stockRiskModel = previousFlag;
      }
    });
  });

  describe('POST /api/v1/chat & GET /api/v1/chat/history', () => {
    const testSessionId = 'sess-integration-test-001';

    it('harus meneruskan chat beserta context real-time dan menyimpan session history', async () => {
      mockRequestChat.mockResolvedValueOnce({
        latencyMs: 850,
        data: {
          sessionId: testSessionId,
          answer: 'Sisa stok Daun Teh saat ini adalah 2000 gram.',
          intent: 'CEK_STOK',
          refused: false,
          sources: [{ type: 'DATABASE', title: 'Stok Bahan Baku', section: null }],
          provider: 'GEMINI',
        },
      });

      const res = await request(app)
        .post('/api/v1/chat')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          message: 'Berapa sisa stok daun teh sekarang?',
          sessionId: testSessionId,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.intent).toBe('CEK_STOK');
      expect(res.body.data.refused).toBe(false);
      expect(res.body.data.provider).toBe('GEMINI');

      // Cek apakah context real-time dikirim ke FastAPI
      const sentChatPayload = mockRequestChat.mock.calls[0][0];
      expect(sentChatPayload.context).toHaveProperty('asOf');
      expect(Array.isArray(sentChatPayload.context.stock)).toBe(true);
      expect(sentChatPayload.context).toHaveProperty('todayRevenue');

      // Kirim pertanyaan kedua pada sesi yang sama untuk memverifikasi history turn terbawa
      mockRequestChat.mockResolvedValueOnce({
        latencyMs: 620,
        data: {
          sessionId: testSessionId,
          answer: 'Maaf, saya hanya membantu informasi operasional toko Mr. Tea & Jasuke.',
          intent: null,
          refused: true,
          sources: [],
          provider: 'GEMINI',
        },
      });

      const secondRes = await request(app)
        .post('/api/v1/chat')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          message: 'Siapa presiden pertama Indonesia?',
          sessionId: testSessionId,
        });

      expect(secondRes.status).toBe(200);
      expect(secondRes.body.data.refused).toBe(true);
      expect(secondRes.body.data.intent).toBeNull();

      const secondSentPayload = mockRequestChat.mock.calls[1][0];
      expect(secondSentPayload.history).toHaveLength(2);
      expect(secondSentPayload.history[0].role).toBe('user');
      expect(secondSentPayload.history[1].role).toBe('assistant');

      // Cek endpoint GET /api/v1/chat/history
      const historyRes = await request(app)
        .get(`/api/v1/chat/history?sessionId=${testSessionId}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.items).toHaveLength(2);
    });
  });
});