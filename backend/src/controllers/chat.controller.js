import * as chatService from '../services/chat.service.js';
import { sendSuccess } from '../utils/response.js';

export async function postChat(req, res, next) {
  try {
    const result = await chatService.sendChatMessage({
      userId: req.user.id,
      role: req.user.role,
      message: req.body.message,
      sessionId: req.body.sessionId,
    });

    return sendSuccess(res, {
      message: 'Jawaban asisten berhasil diperoleh',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getChatHistory(req, res, next) {
  try {
    const result = await chatService.getChatHistory({
      userId: req.user.id,
      sessionId: req.query.sessionId,
      page: req.query.page,
      limit: req.query.limit,
    });

    return sendSuccess(res, {
      message: 'Riwayat percakapan berhasil diambil',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}