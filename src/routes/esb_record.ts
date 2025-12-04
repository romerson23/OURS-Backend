import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import esbRecordController from '@src/controllers/esb-record.controller';

const router = express.Router();

router.post(
  '/esb-records',
  authMiddleware,
  permission(['create-esb-record']),
  esbRecordController.createRecord
);
router.get(
  '/esb-records',
  authMiddleware,
  permission(['read-esb-record']),
  esbRecordController.getRecordList
);
router.get(
  '/esb-records/:id',
  authMiddleware,
  permission(['read-esb-record']),
  esbRecordController.getDetailRecord
);
router.patch(
  '/esb-records/:id',
  authMiddleware,
  permission(['update-esb-record']),
  esbRecordController.updateRecord
);
router.delete(
  '/esb-records',
  authMiddleware,
  permission(['delete-esb-record']),
  esbRecordController.destroyRecord
);

router.post(
  '/esb-records/migrate-branch',
  authMiddleware,
  permission(['update-esb-record']),
  esbRecordController.migrateBranch
);

export default router;
