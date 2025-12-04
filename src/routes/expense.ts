import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import expenseController from '@src/controllers/expense.controller';
import { uploader } from '@src/utils/uploader';

const router = express.Router();

router.post('/expenses', authMiddleware, permission(['create-expense']), expenseController.createExpense);
router.post(
  '/expenses/import',
  authMiddleware,
  permission(['create-expense']),
  uploader.single('expense'),
  expenseController.importExpense
);
router.get('/expenses', authMiddleware, permission(['read-expense']), expenseController.getExpenseList);
router.get(
  '/expenses/template',
  authMiddleware,
  permission(['read-expense']),
  expenseController.exportTemplate
);
router.get('/expenses/:id', authMiddleware, permission(['read-expense']), expenseController.getDetailExpense);
router.patch(
  '/expenses/:id',
  authMiddleware,
  permission(['update-expense']),
  expenseController.updateExpense
);
router.delete('/expenses', authMiddleware, permission(['delete-expense']), expenseController.destroyExpense);
router.post(
  '/expenses/mass-store',
  authMiddleware,
  permission(['create-expense']),
  expenseController.massStoreExpense
);
router.post(
  '/expenses/migrate-branch',
  authMiddleware,
  permission(['update-expense']),
  expenseController.migrateBranch
);

export default router;
