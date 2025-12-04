import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permissionController from '@src/controllers/permission.controller';

const router = express.Router();

router.get('/permissions', authMiddleware, permissionController.getPermissionList);

export default router;
