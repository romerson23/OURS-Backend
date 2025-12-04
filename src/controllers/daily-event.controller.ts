import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';
import dailyEventService from '@src/services/daily-event.service';

async function createDailyEvent(req: Request, res: Response) {
  const result = await dailyEventService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Daily event created successfully',
    result
  });
}

async function getDailyEventList(req: Request, res: Response) {
  const result = await dailyEventService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailDailyEvent(req: Request, res: Response) {
  const result = await dailyEventService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateDailyEvent(req: Request, res: Response) {
  await dailyEventService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Daily event updated successfully'
  });
}

async function destroyDailyEvent(req: Request, res: Response) {
  await dailyEventService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Daily event deleted successfully'
  });
}

export default {
  createDailyEvent,
  getDailyEventList,
  getDetailDailyEvent,
  updateDailyEvent,
  destroyDailyEvent
};
