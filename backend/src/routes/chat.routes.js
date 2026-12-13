import { Router } from 'express';
import auth from '../middlewares/auth.js';
import validate from '../middlewares/validate.js';
import {
  sendChatSchema,
  listChatHistorySchema,
} from '../validators/chat.validator.js';
import * as chatController from '../controllers/chat.controller.js';
import { aiLimiter } from '../middlewares/rateLimiter.js';

const router = Router();

router.use(auth);

router.post('/', aiLimiter, validate(sendChatSchema), chatController.postChat);
router.get('/history', validate(listChatHistorySchema), chatController.getChatHistory);

export default router;
