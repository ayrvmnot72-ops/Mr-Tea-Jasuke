import ApiError from '../utils/ApiError.js';

export default function validate(schema) {
  return (req, _res, next) => {
    const errors = [];

    for (const part of ['params', 'query', 'body']) {
      if (!schema[part]) continue;

      const { error, value } = schema[part].validate(req[part], {
        abortEarly: false,
        stripUnknown: true,
        convert: true,
      });

      if (error) {
        for (const detail of error.details) {
          errors.push({
            field: detail.path.join('.'),
            message: detail.message.replace(/['"]/g, ''),
          });
        }
      } else if (part === 'body') {
        req.body = value;
      } else if (part === 'query') {
        Object.defineProperty(req, part, {
          configurable: true,
          enumerable: true,
          writable: true,
          value,
        });
      } else {
        Object.keys(req[part]).forEach((key) => {
          delete req[part][key];
        });
        Object.assign(req[part], value);
      }
    }

    if (errors.length > 0) {
      return next(ApiError.badRequest('Validasi input gagal', errors));
    }

    return next();
  };
}