import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import revenueController from '@src/controllers/revenue.controller';
import { uploader } from '@src/utils/uploader';

const router = express.Router();

router.post('/revenues', authMiddleware, permission(['create-revenue']), revenueController.createRevenue);
router.post(
  '/revenues/import',
  authMiddleware,
  permission(['create-revenue']),
  uploader.single('revenue'),
  revenueController.importRevenue
);
router.get('/revenues', authMiddleware, permission(['read-revenue']), revenueController.getRevenueList);
router.get(
  '/revenues/template',
  authMiddleware,
  permission(['read-revenue']),
  revenueController.exportTemplate
);
router.get('/revenues/:id', authMiddleware, permission(['read-revenue']), revenueController.getDetailRevenue);
router.patch(
  '/revenues/:id',
  authMiddleware,
  permission(['update-revenue']),
  revenueController.updateRevenue
);
router.delete('/revenues', authMiddleware, permission(['delete-revenue']), revenueController.destroyRevenue);

export default router;
