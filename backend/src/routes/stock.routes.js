import { Router } from 'express';
import * as stockController from '../controllers/stock.controller.js';
import auth from '../middlewares/auth.js';
import requireRole from '../middlewares/requireRole.js';
import validate from '../middlewares/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  createIncomingStockSchema,
  listStockMovementsSchema,
} from '../validators/stock.validator.js';

const router = Router();

router.use(auth);

router.get('/', stockController.getStockStatus);
router.get('/low', stockController.getLowStockItems);
router.post('/incoming', validate(createIncomingStockSchema), stockController.recordIncomingStock);
router.get(
  '/movements',
  requireRole(ROLES.OWNER),
  validate(listStockMovementsSchema),
  stockController.getStockMovements
);

export default router;