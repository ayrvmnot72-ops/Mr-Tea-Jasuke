import { Router } from 'express';
import * as menuController from '../controllers/menu.controller.js';
import auth from '../middlewares/auth.js';
import requireRole from '../middlewares/requireRole.js';
import validate from '../middlewares/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  listMenuItemsSchema,
  createMenuItemSchema,
  updateMenuItemSchema,
  menuIdParamSchema,
  replaceRecipeSchema,
} from '../validators/master.validator.js';

const router = Router();

router.use(auth);

router.get('/', validate(listMenuItemsSchema), menuController.getMenuItems);
router.post('/', requireRole(ROLES.OWNER), validate(createMenuItemSchema), menuController.createMenuItem);
router.put('/:id', requireRole(ROLES.OWNER), validate(updateMenuItemSchema), menuController.updateMenuItem);
router.delete('/:id', requireRole(ROLES.OWNER), validate(menuIdParamSchema), menuController.deleteMenuItem);

router.get('/:id/recipe', requireRole(ROLES.OWNER), validate(menuIdParamSchema), menuController.getMenuRecipe);
router.put('/:id/recipe', requireRole(ROLES.OWNER), validate(replaceRecipeSchema), menuController.updateMenuRecipe);

export default router;