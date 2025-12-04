import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import profitLossController from '@src/controllers/profit-loss.controller';

const router = express.Router();

router.get('/profite-n-loss', authMiddleware, profitLossController.getPNL);
router.get('/v2/profite-n-loss', authMiddleware, profitLossController.getPNLV2);
router.get('/v3/profite-n-loss', authMiddleware, profitLossController.getPNLV3);
router.get('/profite-n-loss/export', authMiddleware, profitLossController.exportPNL);

export default router;
