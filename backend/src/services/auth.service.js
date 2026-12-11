import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import * as userRepository from '../repositories/user.repository.js';

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

export async function loginUser({ username, password }) {
  const user = await userRepository.findByUsername(username);

  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Username atau password salah');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw ApiError.unauthorized('Username atau password salah');
  }

  if (
    env.nodeEnv === 'production' &&
    ((username === 'owner' && password === 'owner123') ||
      (username === 'karyawan' && password === 'karyawan123'))
  ) {
    throw ApiError.unauthorized('Kredensial demo tidak dapat digunakan di production');
  }

  const token = jwt.sign(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn },
  );

  return {
    token,
    user: sanitizeUser(user),
  };
}

export async function getActiveUserProfile(userId) {
  const user = await userRepository.findById(userId);

  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Akun tidak ditemukan atau sudah dinonaktifkan');
  }

  return sanitizeUser(user);
}

export async function changePassword({ userId, currentPassword, newPassword }) {
  const user = await userRepository.findById(userId);
  if (!user || !user.isActive || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw ApiError.badRequest('Password saat ini tidak benar');
  }
  await userRepository.updateById(userId, { passwordHash: await bcrypt.hash(newPassword, 12) });
}
