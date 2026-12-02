import * as menuService from '../services/menu.service.js';
import { sendSuccess } from '../utils/response.js';

export async function getMenuItems(req, res, next) {
  try {
    const items = await menuService.listMenuItems(req.query);
    return sendSuccess(res, {
      message: 'Daftar menu',
      data: items,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createMenuItem(req, res, next) {
  try {
    const item = await menuService.createMenuItem(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Menu berhasil dibuat',
      data: item,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMenuItem(req, res, next) {
  try {
    const item = await menuService.updateMenuItem(req.params.id, req.body);
    return sendSuccess(res, {
      message: 'Menu berhasil diperbarui',
      data: item,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMenuItem(req, res, next) {
  try {
    const item = await menuService.deactivateMenuItem(req.params.id);
    return sendSuccess(res, {
      message: 'Menu dinonaktifkan',
      data: item,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMenuRecipe(req, res, next) {
  try {
    const recipes = await menuService.getMenuRecipes(req.params.id);
    return sendSuccess(res, {
      message: 'Daftar takaran resep menu',
      data: recipes,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMenuRecipe(req, res, next) {
  try {
    const recipes = await menuService.replaceMenuRecipes(req.params.id, req.body.recipes);
    return sendSuccess(res, {
      message: 'Resep berhasil diperbarui',
      data: recipes,
    });
  } catch (err) {
    return next(err);
  }
}