import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import passwordController from '@src/controllers/password.controller';

const router = express.Router();

router.put('/change-password', authMiddleware, passwordController.changePassword);
router.post('/forgot-password', passwordController.forgotPassword);
router.post('/reset-password', passwordController.resetPassword);

export default router;
