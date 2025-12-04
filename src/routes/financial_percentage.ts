import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import financialPercentageController from '@src/controllers/financial-percentage.controller';

const router = express.Router();

router.post(
  '/financial-percentages',
  authMiddleware,
  permission(['create-financial-percentage']),
  financialPercentageController.createPercentage
);
router.get(
  '/financial-percentages',
  authMiddleware,
  permission(['read-financial-percentage']),
  financialPercentageController.getPercentageList
);

router.get(
  '/financial-percentages/:id',
  authMiddleware,
  permission(['read-financial-percentage']),
  financialPercentageController.getDetailPercentage
);
router.patch(
  '/financial-percentages/:id',
  authMiddleware,
  permission(['update-financial-percentage']),
  financialPercentageController.updatePercentage
);
router.delete(
  '/financial-percentages',
  authMiddleware,
  permission(['delete-financial-percentage']),
  financialPercentageController.destroyPercentage
);

export default router;
