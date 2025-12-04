import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import supplierController from '@src/controllers/supplier.controller';

const router = express.Router();

router.post('/suppliers', authMiddleware, permission(['create-supplier']), supplierController.createSupplier);
router.get('/suppliers', authMiddleware, permission(['read-supplier']), supplierController.getSupplierList);
router.get(
  '/suppliers/:id',
  authMiddleware,
  permission(['read-supplier']),
  supplierController.getDetailSupplier
);
router.patch(
  '/suppliers/:id',
  authMiddleware,
  permission(['update-supplier']),
  supplierController.updateSupplier
);
router.delete(
  '/suppliers',
  authMiddleware,
  permission(['delete-supplier']),
  supplierController.destroySupplier
);

export default router;
