import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import productController from '@src/controllers/product.controller';
import { uploader } from '@src/utils/uploader';

const router = express.Router();

router.post(
  '/products',
  authMiddleware,
  permission(['create-product']),
  uploader.any(),
  productController.createProduct
);
router.get('/products', authMiddleware, permission(['read-product']), productController.getProductList);
router.get('/products/:id', authMiddleware, permission(['read-product']), productController.getDetailProduct);
router.patch(
  '/products/:id',
  authMiddleware,
  permission(['update-product']),
  uploader.any(),
  productController.updateProduct
);
router.delete('/products', authMiddleware, permission(['delete-product']), productController.destroyProduct);

export default router;
