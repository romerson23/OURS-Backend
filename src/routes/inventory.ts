import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import inventoryController from '@src/controllers/inventory.controller';

const router = express.Router();

router.post(
  '/inventories',
  authMiddleware,
  permission(['create-inventory']),
  inventoryController.createInventory
);
router.get(
  '/inventories',
  authMiddleware,
  permission(['read-inventory']),
  inventoryController.getInventoryList
);
router.get(
  '/inventories/:id',
  authMiddleware,
  permission(['read-inventory']),
  inventoryController.getDetailInventory
);
router.patch(
  '/inventories/:id',
  authMiddleware,
  permission(['update-inventory']),
  inventoryController.updateInventory
);
router.delete(
  '/inventories',
  authMiddleware,
  permission(['delete-inventory']),
  inventoryController.destroyInventory
);

export default router;
