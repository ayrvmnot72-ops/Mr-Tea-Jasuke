import { Router } from 'express';
import * as shiftController from '../controllers/shift.controller.js';
import auth from '../middlewares/auth.js';
import validate from '../middlewares/validate.js';
import {
  closeShiftSchema,
  listShiftsSchema,
  openShiftSchema,
  shiftIdParamSchema,
} from '../validators/shift.validator.js';

const router = Router();

router.use(auth);

router.get('/', validate(listShiftsSchema), shiftController.getShifts);
router.get('/current', shiftController.getCurrentShift);
router.post('/open', validate(openShiftSchema), shiftController.openShift);
router.post('/:id/close', validate(closeShiftSchema), shiftController.closeShift);
router.get('/:id', validate(shiftIdParamSchema), shiftController.getShiftById);

export default router;