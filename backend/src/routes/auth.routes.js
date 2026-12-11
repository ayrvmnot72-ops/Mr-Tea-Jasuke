import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import auth from '../middlewares/auth.js';
import validate from '../middlewares/validate.js';
import { loginLimiter } from '../middlewares/rateLimiter.js';
import { loginSchema } from '../validators/auth.validator.js';

const router = Router();

router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.get('/me', auth, authController.getMe);
// Token JWT stateless; logout murni memberi balasan agar klien bisa membersihkan sesi.
router.post('/logout', auth, (_req, res) => res.status(204).end());

export default router;