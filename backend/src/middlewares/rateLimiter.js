import rateLimit from 'express-rate-limit';
import { ERROR_CODES } from '../utils/constants.js';

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.',
      code: ERROR_CODES.UNAUTHORIZED,
      data: null,
      errors: null,
    });
  },
});