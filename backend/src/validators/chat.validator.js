import Joi from 'joi';

export const sendChatSchema = {
  body: Joi.object({
    message: Joi.string().trim().min(1).max(1000).required(),
    sessionId: Joi.string().trim().max(100).optional(),
  }),
};

export const listChatHistorySchema = {
  query: Joi.object({
    sessionId: Joi.string().trim().min(1).max(100).required().messages({
      'any.required': 'sessionId wajib diisi',
      'string.empty': 'sessionId tidak boleh kosong',
    }),
  }),
};
