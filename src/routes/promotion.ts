import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import promotionController from '@src/controllers/promotion.controller';

const router = express.Router();

router.post(
  '/promotions',
  authMiddleware,
  permission(['create-promotion']),
  promotionController.createPromotion
);
router.get(
  '/promotions',
  authMiddleware,
  permission(['read-promotion']),
  promotionController.getPromotionList
);
router.get(
  '/promotions/:id',
  authMiddleware,
  permission(['read-promotion']),
  promotionController.getDetailPromotion
);
router.patch(
  '/promotions/:id',
  authMiddleware,
  permission(['update-promotion']),
  promotionController.updatePromotion
);
router.delete(
  '/promotions',
  authMiddleware,
  permission(['delete-promotion']),
  promotionController.destroyPromotion
);

export default router;
