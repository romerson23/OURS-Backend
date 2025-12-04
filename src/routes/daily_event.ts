import express from 'express';
import authMiddleware from '@src/middlewares/auth';
import permission from '@src/middlewares/permission';
import dailyEventController from '@src/controllers/daily-event.controller';

const router = express.Router();

router.post(
  '/daily-events',
  authMiddleware,
  permission(['create-daily-event']),
  dailyEventController.createDailyEvent
);
router.get(
  '/daily-events',
  authMiddleware,
  permission(['read-daily-event']),
  dailyEventController.getDailyEventList
);
router.get(
  '/daily-events/:id',
  authMiddleware,
  permission(['read-daily-event']),
  dailyEventController.getDetailDailyEvent
);
router.patch(
  '/daily-events/:id',
  authMiddleware,
  permission(['update-daily-event']),
  dailyEventController.updateDailyEvent
);
router.delete(
  '/daily-events',
  authMiddleware,
  permission(['delete-daily-event']),
  dailyEventController.destroyDailyEvent
);

export default router;
