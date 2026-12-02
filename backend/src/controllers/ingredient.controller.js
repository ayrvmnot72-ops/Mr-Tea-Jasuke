import * as ingredientService from '../services/ingredient.service.js';
import { sendSuccess } from '../utils/response.js';

export async function getIngredients(_req, res, next) {
  try {
    const items = await ingredientService.listIngredients();
    return sendSuccess(res, {
      message: 'Daftar bahan baku',
      data: items,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createIngredient(req, res, next) {
  try {
    const item = await ingredientService.createIngredient(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Bahan baku berhasil dibuat',
      data: item,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateIngredient(req, res, next) {
  try {
    const item = await ingredientService.updateIngredient(req.params.id, req.body);
    return sendSuccess(res, {
      message: 'Bahan baku berhasil diperbarui',
      data: item,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteIngredient(req, res, next) {
  try {
    await ingredientService.deactivateIngredient(req.params.id);
    return sendSuccess(res, {
      message: 'Bahan baku dihapus',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
}