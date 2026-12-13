import { Router } from 'express';
import auth from '../middlewares/auth.js';
import requireRole from '../middlewares/requireRole.js';
import validate from '../middlewares/validate.js';
import { ROLES } from '../utils/constants.js';
import * as userController from '../controllers/user.controller.js';
import { createUserSchema, updateUserStatusSchema } from '../validators/user.validator.js';

const router = Router();
router.use(auth, requireRole(ROLES.OWNER));
router.get('/', userController.listUsers);
router.post('/', validate(createUserSchema), userController.createUser);
router.patch('/:id/status', validate(updateUserStatusSchema), userController.updateUserStatus);
export default router;
