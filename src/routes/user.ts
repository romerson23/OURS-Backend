import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import userController from '@src/controllers/user.controller';
import permission from '@src/middlewares/permission';

const router = express.Router();

router.post('/users', authMiddleware, permission(['create-user']), userController.createUser);
router.get('/users', authMiddleware, permission(['read-user']), userController.getUserList);
router.get('/users/:id', authMiddleware, permission(['read-user']), userController.getDetailUser);
router.patch('/users/:id', authMiddleware, permission(['update-user']), userController.updateUser);
router.delete('/users', authMiddleware, permission(['delete-user']), userController.destroyUser);

export default router;
