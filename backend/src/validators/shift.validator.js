import Joi from 'joi';
import { SHIFT_NUMBERS, SHIFT_STATUS } from '../utils/constants.js';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const shiftCountItemSchema = Joi.object({
  ingredientId: Joi.number().integer().positive().required().messages({
    'number.base': 'ingredientId harus berupa angka',
    'number.integer': 'ingredientId harus berupa bilangan bulat',
    'number.positive': 'ingredientId harus lebih besar dari 0',
    'any.required': 'ingredientId wajib diisi',
  }),
  physicalStock: Joi.number().min(0).required().messages({
    'number.base': 'physicalStock harus berupa angka',
    'number.min': 'physicalStock tidak boleh bernilai negatif',
    'any.required': 'physicalStock wajib diisi',
  }),
});

export const listShiftsSchema = {
  query: Joi.object({
    date: Joi.string().pattern(DATE_ONLY_REGEX).optional().messages({
      'string.pattern.base': 'date harus berformat YYYY-MM-DD',
    }),
    status: Joi.string()
      .valid(...Object.values(SHIFT_STATUS))
      .optional()
      .messages({
        'any.only': `status harus salah satu dari: ${Object.values(SHIFT_STATUS).join(', ')}`,
      }),
  }),
};

export const openShiftSchema = {
  body: Joi.object({
    shiftNumber: Joi.number()
      .integer()
      .valid(...SHIFT_NUMBERS)
      .required()
      .messages({
        'number.base': 'shiftNumber harus berupa angka',
        'number.integer': 'shiftNumber harus berupa bilangan bulat',
        'any.only': 'shiftNumber harus bernilai 1, 2, atau 3',
        'any.required': 'shiftNumber wajib diisi',
      }),
  }),
};

export const shiftIdParamSchema = {
  params: Joi.object({
    id: Joi.number().integer().positive().required().messages({
      'number.base': 'id shift harus berupa angka',
      'number.integer': 'id shift harus berupa bilangan bulat',
      'number.positive': 'id shift harus lebih besar dari 0',
      'any.required': 'id shift wajib diisi',
    }),
  }),
};

export const closeShiftSchema = {
  params: shiftIdParamSchema.params,
  body: Joi.object({
    counts: Joi.array()
      .items(shiftCountItemSchema)
      .min(1)
      .unique('ingredientId')
      .required()
      .messages({
        'array.base': 'counts harus berupa array',
        'array.min': 'counts minimal berisi 1 bahan baku',
        'array.unique': 'Terdapat duplikasi ingredientId pada counts',
        'any.required': 'counts wajib diisi',
      }),
  }),
};