import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import financialRecordController from '@src/controllers/financial-record.controller';

const router = express.Router();

router.post(
  '/financial-records',
  authMiddleware,
  permission(['create-financial-record']),
  financialRecordController.createRecord
);
router.get(
  '/financial-records',
  authMiddleware,
  permission(['read-financial-record']),
  financialRecordController.getRecordList
);

router.get(
  '/financial-records/export',
  authMiddleware,
  permission(['read-financial-record']),
  financialRecordController.exportRecord
);

router.get(
  '/financial-records/:id',
  authMiddleware,
  permission(['read-financial-record']),
  financialRecordController.getDetailRecord
);
router.patch(
  '/financial-records/:id',
  authMiddleware,
  permission(['update-financial-record']),
  financialRecordController.updateRecord
);
router.delete(
  '/financial-records',
  authMiddleware,
  permission(['delete-financial-record']),
  financialRecordController.destroyRecord
);
router.get(
  '/base-financial-records',
  authMiddleware,
  permission(['read-financial-record']),
  financialRecordController.getBaseRecordList
);

router.get(
  '/expense-financial-records',
  authMiddleware,
  permission(['read-financial-record']),
  financialRecordController.getRecordListForExpense
);

router.post(
  '/financial-records/migrate-branch',
  authMiddleware,
  permission(['update-financial-record']),
  financialRecordController.migrateBranch
);

router.post(
  '/financial-records/generate-json',
  authMiddleware,
  permission(['read-financial-record']),
  financialRecordController.generateJson
);

export default router;
