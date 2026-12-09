import { Router } from 'express';
import auth from '../middlewares/auth.js';
import requireRole from '../middlewares/requireRole.js';
import validate from '../middlewares/validate.js';
import {
  createForecastSchema,
  listForecastHistorySchema,
} from '../validators/forecast.validator.js';
import * as forecastController from '../controllers/forecast.controller.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

router.use(auth, requireRole(ROLES.OWNER));

router.post('/', validate(createForecastSchema), forecastController.createForecast);
router.get(
  '/history',
  validate(listForecastHistorySchema),
  forecastController.getForecastHistory
);

export default router;