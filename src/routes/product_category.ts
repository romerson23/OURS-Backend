import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import productCategory from '@src/controllers/product-category.controller';

const router = express.Router();

router.post(
  '/product-categories',
  authMiddleware,
  permission(['create-product-category']),
  productCategory.createCategory
);
router.get(
  '/product-categories',
  authMiddleware,
  permission(['read-product-category']),
  productCategory.getCategoryList
);
router.get(
  '/product-categories/:id',
  authMiddleware,
  permission(['read-product-category']),
  productCategory.getDetailCategory
);
router.patch(
  '/product-categories/:id',
  authMiddleware,
  permission(['update-product-category']),
  productCategory.updateCategory
);
router.delete(
  '/product-categories',
  authMiddleware,
  permission(['delete-product-category']),
  productCategory.destroyCategory
);

export default router;
