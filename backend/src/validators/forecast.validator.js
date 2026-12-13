import Joi from 'joi';
import { dateOnly } from './dateOnly.js';

export const createForecastSchema = {
  body: Joi.object({
    targetDate: dateOnly('targetDate').optional(),
  }).default({}),
};

export const listForecastHistorySchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
  }),
};
