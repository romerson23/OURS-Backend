import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import esbController from '@src/controllers/esb.controller';

const router = express.Router();

router.get('/esb/products', authMiddleware, esbController.getEsbProducts);
router.post('/esb/sales', authMiddleware, esbController.getEsbSales);
router.get('/esb/branches', authMiddleware, esbController.getEsbBranch);
router.get('/esb/general-ledger', authMiddleware, esbController.getEsbGeneralLedger);
router.get('/esb/general-ledger-summary', authMiddleware, esbController.getGeneralLedgerSummary);
router.get('/v2/esb/general-ledger-summary', authMiddleware, esbController.getGeneralLedgerSummaryV2);
router.get('/v3/esb/general-ledger-summary', authMiddleware, esbController.getGeneralLedgerSummaryV3);

export default router;
