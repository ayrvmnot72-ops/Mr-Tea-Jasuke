import { Router } from 'express';
import * as recapController from '../controllers/recap.controller.js';
import auth from '../middlewares/auth.js';
import requireRole from '../middlewares/requireRole.js';
import validate from '../middlewares/validate.js';
import { ROLES } from '../utils/constants.js';
import { listRecapsSchema, recapDateParamSchema } from '../validators/recap.validator.js';

const router = Router();

router.use(auth, requireRole(ROLES.OWNER));

router.get('/', validate(listRecapsSchema), recapController.getRecaps);
router.get('/:date', validate(recapDateParamSchema), recapController.getRecapByDate);

export default router;