import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import profileController from '@src/controllers/profile.controller';

const router = express.Router();

router.get('/profile', authMiddleware, profileController.getProfile);
router.patch('/profile', authMiddleware, profileController.update);

export default router;
