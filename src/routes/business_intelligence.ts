import express from 'express';
import authMiddleware from '@src/middlewares/auth';
// import permission from '@src/middlewares/permission';
import businessIntelligenceController from '@src/controllers/business-intelligence.controller';

const router = express.Router();

router.post('/business-intelligence/ask', authMiddleware, businessIntelligenceController.ask);
router.get('/business-intelligence/chats', authMiddleware, businessIntelligenceController.getChats);

export default router;
