import { Router } from 'express';
import env from '../config/env.js';
import prisma from '../config/prisma.js';
import auth from '../middlewares/auth.js';
import authRoutes from './auth.routes.js';
import menuRoutes from './menu.routes.js';
import orderRoutes from './order.routes.js';
import stockRoutes from './stock.routes.js';
import ingredientRoutes from './ingredient.routes.js';
import shiftRoutes from './shift.routes.js';
import recapRoutes from './recap.routes.js';
import forecastRoutes from './forecast.routes.js';
import chatRoutes from './chat.routes.js';
import userRoutes from './user.routes.js';
import { sendSuccess } from '../utils/response.js';
import { ERROR_CODES } from '../utils/constants.js';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return sendSuccess(res, {
      message: 'Server dan database aktif',
      data: {
        status: 'healthy',
        database: 'connected',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (_err) {
    return res.status(503).json({
      success: false,
      message: 'Database tidak dapat dijangkau',
      code: ERROR_CODES.INTERNAL_ERROR,
      data: null,
      errors: null,
    });
  }
});

router.get('/config', auth, (_req, res) => {
  return sendSuccess(res, {
    message: 'Konfigurasi aplikasi',
    data: {
      features: env.features,
      dashboardUrl: env.dashboardUrl,
    },
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/menu-items', menuRoutes);
router.use('/ingredients', ingredientRoutes);
router.use('/orders', orderRoutes);
router.use('/stock', stockRoutes);
router.use('/shifts', shiftRoutes);
router.use('/recaps', recapRoutes);
router.use('/forecast', forecastRoutes);
router.use('/chat', chatRoutes);

export default router;
