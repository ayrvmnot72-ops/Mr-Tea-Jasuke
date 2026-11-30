import ApiError from '../utils/ApiError.js';

export default function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden('Peran pengguna tidak memiliki hak akses (khusus OWNER)'));
    }
    return next();
  };
}