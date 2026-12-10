import Joi from 'joi';

const idParams = Joi.object({ id: Joi.number().integer().positive().required() });

export const createUserSchema = {
  body: Joi.object({
    name: Joi.string().trim().min(1).max(120).required(),
    username: Joi.string().trim().alphanum().min(3).max(50).required(),
    password: Joi.string().min(12).required(),
    role: Joi.string().valid('OWNER', 'EMPLOYEE').default('EMPLOYEE'),
  }),
};

export const updateUserStatusSchema = {
  params: idParams,
  body: Joi.object({ isActive: Joi.boolean().required() }),
};
