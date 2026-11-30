import ApiError from '../utils/ApiError.js';

export default function notFound(req, _res, next) {
  next(ApiError.notFound(`Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`));
}