import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import saleController from '@src/controllers/sale.controller';

const router = express.Router();

router.post('/sales', authMiddleware, permission(['create-sale']), saleController.createSale);
router.get('/sales', authMiddleware, permission(['read-sale']), saleController.getSaleList);
router.get('/sales/export', authMiddleware, permission(['read-sale']), saleController.exportSale);
router.get('/sales/:id', authMiddleware, permission(['read-sale']), saleController.getDetailSale);
router.patch('/sales/:id', authMiddleware, permission(['update-sale']), saleController.updateSale);
router.delete('/sales', authMiddleware, permission(['delete-sale']), saleController.destroySale);

export default router;
