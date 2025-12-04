import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import reportReceiverController from '@src/controllers/report-receiver.controller';

const router = express.Router();

router.post(
  '/report-receivers',
  authMiddleware,
  permission(['create-report-receiver']),
  reportReceiverController.createReportReceiver
);
router.get(
  '/report-receivers',
  authMiddleware,
  permission(['read-report-receiver']),
  reportReceiverController.getReportReceiverList
);
router.get(
  '/report-receivers/:id',
  authMiddleware,
  permission(['read-report-receiver']),
  reportReceiverController.getDetailReportReceiver
);
router.patch(
  '/report-receivers/:id',
  authMiddleware,
  permission(['update-report-receiver']),
  reportReceiverController.updateReportReceiver
);
router.delete(
  '/report-receivers',
  authMiddleware,
  permission(['delete-report-receiver']),
  reportReceiverController.destroyReportReceiver
);
router.post(
  '/report-receivers/migrate-branch',
  authMiddleware,
  permission(['update-report-receiver']),
  reportReceiverController.migrateBranch
);

export default router;
