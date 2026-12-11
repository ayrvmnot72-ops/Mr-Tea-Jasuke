import { loginSchema } from '../../src/validators/auth.validator.js';
import {
  createMenuItemSchema,
  replaceRecipeSchema,
} from '../../src/validators/menu.validator.js';
import { createIngredientSchema } from '../../src/validators/ingredient.validator.js';

describe('Unit Test: Validators Batch 1', () => {
  test('Menolak login jika username atau password kosong', () => {
    const { error } = loginSchema.body.validate({ username: '', password: '' });
    expect(error).toBeDefined();
  });

  test('Menolak menu baru jika harga 0, negatif, atau nama kosong', () => {
    const zeroPrice = createMenuItemSchema.body.validate({
      name: 'Teh Tes',
      category: 'MINUMAN_REGULER',
      price: 0,
    });
    const negativePrice = createMenuItemSchema.body.validate({
      name: 'Teh Tes',
      category: 'MINUMAN_REGULER',
      price: -5000,
    });
    const emptyName = createMenuItemSchema.body.validate({
      name: '',
      category: 'MINUMAN_REGULER',
      price: 5000,
    });

    expect(zeroPrice.error).toBeDefined();
    expect(negativePrice.error).toBeDefined();
    expect(emptyName.error).toBeDefined();
  });

  test('Menolak takaran resep jika quantity 0 atau negatif', () => {
    const zeroQty = replaceRecipeSchema.body.validate({
      recipes: [{ ingredientId: 1, quantity: 0 }],
    });
    const negQty = replaceRecipeSchema.body.validate({
      recipes: [{ ingredientId: 1, quantity: -10 }],
    });

    expect(zeroQty.error).toBeDefined();
    expect(negQty.error).toBeDefined();
  });

  test('Menolak bahan baku jika stok negatif atau criticalStock > minStock', () => {
    const negStock = createIngredientSchema.body.validate({
      name: 'Gula',
      unit: 'gram',
      currentStock: -1,
      minStock: 100,
      criticalStock: 50,
    });
    const invalidCritical = createIngredientSchema.body.validate({
      name: 'Gula',
      unit: 'gram',
      currentStock: 500,
      minStock: 100,
      criticalStock: 150,
    });

    expect(negStock.error).toBeDefined();
    expect(invalidCritical.error).toBeDefined();
  });
});