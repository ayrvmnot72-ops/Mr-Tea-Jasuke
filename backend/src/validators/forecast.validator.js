import Joi from 'joi';

export const createForecastSchema = {
  body: Joi.object({
    historyDays: Joi.number().integer().min(1).max(60).default(14),
  }).default({ historyDays: 14 }),
};

export const listForecastHistorySchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
  }),
};