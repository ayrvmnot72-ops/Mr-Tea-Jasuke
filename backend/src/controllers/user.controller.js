import * as userService from '../services/user.service.js';
import { sendSuccess } from '../utils/response.js';

export async function listUsers(_req, res, next) {
  try {
    return sendSuccess(res, { message: 'Daftar pengguna', data: await userService.listUsers() });
  } catch (err) { return next(err); }
}

export async function createUser(req, res, next) {
  try {
    const data = await userService.createUser(req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Pengguna berhasil dibuat', data });
  } catch (err) { return next(err); }
}

export async function updateUserStatus(req, res, next) {
  try {
    const data = await userService.updateUserStatus({
      id: Number(req.params.id), ...req.body, actorId: req.user.id,
    });
    return sendSuccess(res, { message: 'Status pengguna berhasil diperbarui', data });
  } catch (err) { return next(err); }
}
