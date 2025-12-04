import reportReceiverService from '@src/services/report-receiver.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createReportReceiver(req: Request, res: Response) {
  const result = await reportReceiverService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Report receiver created successfully',
    result
  });
}

async function getReportReceiverList(req: Request, res: Response) {
  const result = await reportReceiverService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailReportReceiver(req: Request, res: Response) {
  const result = await reportReceiverService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateReportReceiver(req: Request, res: Response) {
  await reportReceiverService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Report receiver updated successfully'
  });
}

async function destroyReportReceiver(req: Request, res: Response) {
  await reportReceiverService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Report receiver deleted successfully'
  });
}

async function migrateBranch(req: Request, res: Response) {
  await reportReceiverService.migrateBranch(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Report receiver migrated successfully'
  });
}

export default {
  createReportReceiver,
  getReportReceiverList,
  getDetailReportReceiver,
  updateReportReceiver,
  destroyReportReceiver,
  migrateBranch
};
