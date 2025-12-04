import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import roleController from '@src/controllers/role.controller';

const router = express.Router();

router.post('/roles', authMiddleware, permission(['create-role']), roleController.createRole);
router.get('/roles', authMiddleware, permission(['read-role']), roleController.getRoleList);
router.get('/roles/:id', authMiddleware, permission(['read-role']), roleController.getRoleDetail);
router.patch('/roles/:id', authMiddleware, permission(['update-role']), roleController.updateRole);
router.delete('/roles', authMiddleware, permission(['delete-role']), roleController.destroyRole);

export default router;
