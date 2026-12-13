import Joi from 'joi';

export const loginSchema = {
  body: Joi.object({
    username: Joi.string().trim().min(1).required().messages({
      'string.empty': 'username wajib diisi',
      'any.required': 'username wajib diisi',
    }),
    password: Joi.string().min(1).required().messages({
      'string.empty': 'password wajib diisi',
      'any.required': 'password wajib diisi',
    }),
  }),
};

export const changePasswordSchema = {
  body: Joi.object({
    currentPassword: Joi.string().min(1).required(),
    newPassword: Joi.string().min(12).required().invalid(Joi.ref('currentPassword')),
  }),
};
