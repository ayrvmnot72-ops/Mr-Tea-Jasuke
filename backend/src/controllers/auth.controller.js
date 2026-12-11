import * as authService from '../services/auth.service.js';
import { sendSuccess } from '../utils/response.js';

export async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.body);
    return sendSuccess(res, {
      message: 'Login berhasil',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const profile = await authService.getActiveUserProfile(req.user.id);
    return sendSuccess(res, {
      message: 'Profil user aktif',
      data: profile,
    });
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    await authService.changePassword({ userId: req.user.id, ...req.body });
    return sendSuccess(res, { message: 'Password berhasil diubah', data: null });
  } catch (err) {
    return next(err);
  }
}
