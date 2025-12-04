import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import esbTransactionController from '@src/controllers/esb-transaction.controller';

const router = express.Router();

router.get('/esb-transactions', authMiddleware, esbTransactionController.getTransactionList);
router.post('/esb-transactions/sync', authMiddleware, esbTransactionController.syncESB);

export default router;
