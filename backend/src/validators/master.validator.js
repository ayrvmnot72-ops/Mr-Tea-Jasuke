import Joi from 'joi';
import {
  MENU_CATEGORIES,
  PRICE_SOURCES,
  RECIPE_SOURCES,
  DATA_SOURCES,
} from '../utils/constants.js';

const idParamSchema = Joi.object({
  id: Joi.number().integer().min(1).required().messages({
    'number.base': 'id harus berupa angka',
    'number.min': 'id harus lebih besar dari 0',
  }),
});

export const listMenuItemsSchema = {
  query: Joi.object({
    includeInactive: Joi.boolean().default(false),
    category: Joi.string()
      .valid(...MENU_CATEGORIES)
      .optional(),
    search: Joi.string().trim().allow('').optional(),
  }),
};

export const createMenuItemSchema = {
  body: Joi.object({
    name: Joi.string().trim().min(1).required(),
    category: Joi.string()
      .valid(...MENU_CATEGORIES)
      .required(),
    price: Joi.number().integer().min(1).required().messages({
      'number.min': 'price harus lebih besar dari 0',
    }),
    code: Joi.string().trim().min(1).optional(),
    priceSource: Joi.string()
      .valid(...PRICE_SOURCES)
      .default('ASUMSI'),
    recipeSource: Joi.string()
      .valid(...RECIPE_SOURCES)
      .default('ASUMSI_RESEP'),
  }),
};

export const updateMenuItemSchema = {
  params: idParamSchema,
  body: Joi.object({
    name: Joi.string().trim().min(1).optional(),
    category: Joi.string()
      .valid(...MENU_CATEGORIES)
      .optional(),
    price: Joi.number().integer().min(1).optional().messages({
      'number.min': 'price harus lebih besar dari 0',
    }),
    isActive: Joi.boolean().optional(),
    priceSource: Joi.string()
      .valid(...PRICE_SOURCES)
      .optional(),
    recipeSource: Joi.string()
      .valid(...RECIPE_SOURCES)
      .optional(),
  })
    .min(1)
    .messages({
      'object.min': 'Minimal satu field harus diisi untuk diperbarui',
    }),
};

export const menuIdParamSchema = {
  params: idParamSchema,
};

export const replaceRecipeSchema = {
  params: idParamSchema,
  body: Joi.object({
    recipes: Joi.array()
      .items(
        Joi.object({
          ingredientId: Joi.number().integer().min(1).required(),
          quantity: Joi.number().min(0.01).required().messages({
            'number.min': 'quantity harus lebih besar dari 0',
          }),
        }),
      )
      .required(),
  }),
};

export const createIngredientSchema = {
  body: Joi.object({
    code: Joi.string().trim().min(1).optional(),
    name: Joi.string().trim().min(1).required(),
    category: Joi.string().trim().min(1).default('Bahan Utama'),
    unit: Joi.string().trim().min(1).required(),
    currentStock: Joi.number().min(0).required(),
    defaultOpeningStock: Joi.number().min(0).optional(),
    minStock: Joi.number().min(0).required(),
    criticalStock: Joi.number()
      .min(0)
      .max(Joi.ref('minStock'))
      .required()
      .messages({
        'number.max': 'criticalStock harus lebih kecil atau sama dengan minStock',
      }),
    dataSource: Joi.string()
      .valid(...DATA_SOURCES)
      .default('ASUMSI'),
  }),
};

export const updateIngredientSchema = {
  params: idParamSchema,
  body: Joi.object({
    name: Joi.string().trim().min(1).optional(),
    unit: Joi.string().trim().min(1).optional(),
    category: Joi.string().trim().min(1).optional(),
    defaultOpeningStock: Joi.number().min(0).optional(),
    minStock: Joi.number().min(0).optional(),
    criticalStock: Joi.number().min(0).optional(),
    dataSource: Joi.string()
      .valid(...DATA_SOURCES)
      .optional(),
  })
    .min(1)
    .messages({
      'object.min': 'Minimal satu field harus diisi untuk diperbarui',
    }),
};

export const ingredientIdParamSchema = {
  params: idParamSchema,
};