import Joi from 'joi';
import { MOVEMENT_TYPES } from '../utils/constants.js';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const incomingStockItemSchema = Joi.object({
  ingredientId: Joi.number().integer().positive().required().messages({
    'number.base': 'ingredientId harus berupa angka',
    'number.integer': 'ingredientId harus berupa bilangan bulat',
    'number.positive': 'ingredientId harus lebih besar dari 0',
    'any.required': 'ingredientId wajib diisi',
  }),
  quantity: Joi.number().min(0.01).required().messages({
    'number.base': 'quantity harus berupa angka',
    'number.min': 'quantity minimal bernilai 0.01',
    'any.required': 'quantity wajib diisi',
  }),
  note: Joi.string().trim().max(255).allow('', null).optional().messages({
    'string.base': 'note harus berupa teks',
    'string.max': 'note maksimal 255 karakter',
  }),
});

export const createIncomingStockSchema = {
  body: Joi.object({
    items: Joi.array().items(incomingStockItemSchema).min(1).required().messages({
      'array.base': 'items harus berupa array',
      'array.min': 'items minimal berisi 1 bahan baku',
      'any.required': 'items wajib diisi',
    }),
  }),
};

export const listStockMovementsSchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    ingredientId: Joi.number().integer().positive().optional().messages({
      'number.base': 'ingredientId harus berupa angka',
      'number.integer': 'ingredientId harus berupa bilangan bulat',
      'number.positive': 'ingredientId harus lebih besar dari 0',
    }),
    date: Joi.string().pattern(DATE_ONLY_REGEX).optional().messages({
      'string.pattern.base': 'date harus berformat YYYY-MM-DD',
    }),
    type: Joi.string()
      .valid(...Object.values(MOVEMENT_TYPES))
      .optional()
      .messages({
        'any.only': `type harus salah satu dari: ${Object.values(MOVEMENT_TYPES).join(', ')}`,
      }),
  }),
};

export const dailyStockSchema = {
  query: Joi.object({
    date: Joi.string()
      .pattern(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .messages({ 'string.pattern.base': 'Format date harus YYYY-MM-DD' }),
  }),
};
