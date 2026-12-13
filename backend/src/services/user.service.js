import bcrypt from 'bcryptjs';
import ApiError from '../utils/ApiError.js';
import * as userRepository from '../repositories/user.repository.js';

const safeUser = ({ id, name, username, role, isActive, createdAt }) =>
  ({ id, name, username, role, isActive, createdAt });

export async function listUsers() {
  return (await userRepository.findAll()).map(safeUser);
}

export async function createUser({ name, username, password, role }) {
  const user = await userRepository.create({
    name, username, role, passwordHash: await bcrypt.hash(password, 12), isActive: true,
  });
  return safeUser(user);
}

export async function updateUserStatus({ id, isActive, actorId }) {
  const user = await userRepository.findById(id);
  if (!user) throw ApiError.notFound('Pengguna tidak ditemukan');
  if (id === actorId && !isActive) throw ApiError.badRequest('Akun yang sedang digunakan tidak dapat dinonaktifkan');
  return safeUser(await userRepository.updateById(id, { isActive }));
}
