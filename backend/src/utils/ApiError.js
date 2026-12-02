import { ERROR_CODES } from './constants.js';

export default class ApiError extends Error {
  constructor({
    statusCode = 500,
    message = 'Terjadi kesalahan pada server',
    code = ERROR_CODES.INTERNAL_ERROR,
    errors = null,
  }) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Validasi input gagal', errors = null) {
    return new ApiError({
      statusCode: 400,
      message,
      code: ERROR_CODES.VALIDATION_ERROR,
      errors,
    });
  }

  static unauthorized(message = 'Autentikasi diperlukan atau token tidak valid') {
    return new ApiError({
      statusCode: 401,
      message,
      code: ERROR_CODES.UNAUTHORIZED,
    });
  }

  static forbidden(message = 'Anda tidak memiliki hak akses untuk fitur ini') {
    return new ApiError({
      statusCode: 403,
      message,
      code: ERROR_CODES.FORBIDDEN,
    });
  }

  static notFound(message = 'Data tidak ditemukan') {
    return new ApiError({
      statusCode: 404,
      message,
      code: ERROR_CODES.NOT_FOUND,
    });
  }

static conflict(message = 'Konflik data', code = ERROR_CODES.CONFLICT) {
    return new ApiError({
      statusCode: 409,
      message,
      code,
    });
  }
}