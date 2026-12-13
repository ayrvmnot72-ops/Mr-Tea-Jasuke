import Joi from 'joi';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const listRecapsSchema = {
  query: Joi.object({
    startDate: Joi.string().pattern(DATE_ONLY_REGEX).optional().messages({
      'string.pattern.base': 'startDate harus berformat YYYY-MM-DD',
    }),
    endDate: Joi.string().pattern(DATE_ONLY_REGEX).optional().messages({
      'string.pattern.base': 'endDate harus berformat YYYY-MM-DD',
    }),
  }),
};

export const recapDateParamSchema = {
  params: Joi.object({
    date: Joi.string().pattern(DATE_ONLY_REGEX).required().messages({
      'string.pattern.base': 'date harus berformat YYYY-MM-DD',
      'any.required': 'date wajib diisi',
    }),
  }),
};