import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import branchController from '@src/controllers/branch.controller';
// import storeController from '@src/controllers/store.controller';

const router = express.Router();

/* Branch Routes */
router.post('/branches', authMiddleware, permission(['create-branch']), branchController.create);
router.get('/branches', authMiddleware, permission(['read-branch']), branchController.getBranchList);
router.get('/branches/current-user', authMiddleware, branchController.getUserBranchList);
router.get('/branches/:id', authMiddleware, permission(['read-branch']), branchController.getDetailBranch);
router.patch('/branches/:id', authMiddleware, permission(['update-branch']), branchController.update);
router.delete('/branches', authMiddleware, permission(['delete-branch']), branchController.remove);

/* Store Routes */
// router.post(
//   '/branches/:branch_id/stores',
//   authMiddleware,
//   permission(['create-store']),
//   storeController.create
// );
// router.get(
//   '/branches/:branch_id/stores',
//   authMiddleware,
//   permission(['read-store']),
//   storeController.getStores
// );
// router.get(
//   '/branches/:branch_id/stores/:store_id',
//   authMiddleware,
//   permission(['read-store']),
//   storeController.getDetailStore
// );
// router.patch(
//   '/branches/:branch_id/stores/:store_id',
//   authMiddleware,
//   permission(['update-store']),
//   storeController.update
// );
// router.delete(
//   '/branches/:branch_id/stores/:store_id',
//   authMiddleware,
//   permission(['delete-store']),
//   storeController.remove
// );

export default router;
