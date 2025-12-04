import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import financialCategoryController from '@src/controllers/financial-category.controller';

const router = express.Router();

router.post(
  '/financial-categories',
  authMiddleware,
  permission(['create-financial-category']),
  financialCategoryController.createCategory
);
router.get(
  '/financial-categories',
  authMiddleware,
  permission(['read-financial-category']),
  financialCategoryController.getCategoryList
);
router.get(
  '/financial-categories/:id',
  authMiddleware,
  permission(['read-financial-category']),
  financialCategoryController.getDetailCategory
);
router.patch(
  '/financial-categories/:id',
  authMiddleware,
  permission(['update-financial-category']),
  financialCategoryController.updateCategory
);
router.delete(
  '/financial-categories',
  authMiddleware,
  permission(['delete-financial-category']),
  financialCategoryController.destroyCategory
);
router.post(
  '/financial-categories/migrate-branch',
  authMiddleware,
  permission(['update-financial-category']),
  financialCategoryController.migrateBranch
);

export default router;
