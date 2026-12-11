import { Router } from 'express';
import * as ingredientController from '../controllers/ingredient.controller.js';
import auth from '../middlewares/auth.js';
import requireRole from '../middlewares/requireRole.js';
import validate from '../middlewares/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  createIngredientSchema,
  updateIngredientSchema,
  ingredientIdParamSchema,
} from '../validators/ingredient.validator.js';

const router = Router();

router.use(auth);

router.get('/', ingredientController.getIngredients);
router.post('/', requireRole(ROLES.OWNER), validate(createIngredientSchema), ingredientController.createIngredient);
router.put('/:id', requireRole(ROLES.OWNER), validate(updateIngredientSchema), ingredientController.updateIngredient);
router.delete('/:id', requireRole(ROLES.OWNER), validate(ingredientIdParamSchema), ingredientController.deleteIngredient);

export default router;