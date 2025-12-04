import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import summaryController from '@src/controllers/summary.controller';

const router = express.Router();

router.get('/summary', authMiddleware, summaryController.getSummary);
router.get('/summary/esb', authMiddleware, summaryController.getEsbSummary);
router.get('/v2/summary', authMiddleware, summaryController.getSummaryV2);

export default router;
