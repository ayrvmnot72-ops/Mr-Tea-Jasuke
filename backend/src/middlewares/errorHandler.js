import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import { ERROR_CODES } from '../utils/constants.js';
export default function errorHandler(err, _req, res, _next) {
  
  // console.error(err)
  // Error unik Prisma (misalnya kode menu/bahan sudah dipakai)
  if (err?.code === 'P2002') {
    return res.status(409).json({
      success: false,
      message: 'Data dengan kode atau nilai unik tersebut sudah terdaftar',
      code: ERROR_CODES.CONFLICT,
      data: null,
      errors: null,
    });
  }

  // Record tidak ditemukan pada operasi update/delete Prisma
  if (err?.code === 'P2025') {
    return res.status(404).json({
      success: false,
      message: 'Data tidak ditemukan',
      code: ERROR_CODES.NOT_FOUND,
      data: null,
      errors: null,
    });
  }

  // JSON body rusak dari express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Format JSON pada request body tidak valid',
      code: ERROR_CODES.VALIDATION_ERROR,
      data: null,
      errors: null,
    });
  }
  const isApiError = err instanceof ApiError || Boolean(err?.statusCode);
  const statusCode = isApiError ? err.statusCode : 500;
  const message = isApiError ? err.message : 'Terjadi kesalahan internal pada server';
  const code = isApiError ? err.code : ERROR_CODES.INTERNAL_ERROR;
  const errors = isApiError ? err.errors : null;

  if (!isApiError && env.nodeEnv !== 'test') {
    console.error('[UNHANDLED ERROR]', err);
  }

  return res.status(statusCode).json({
    success: false,
    message,
    code,
    data: null,
    errors,
    ...(env.nodeEnv === 'development' && !isApiError ? { stack: err.stack } : {}),
  });
}