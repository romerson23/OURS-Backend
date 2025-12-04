import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';
import revenueService from '@src/services/revenue.service';

async function createRevenue(req: Request, res: Response) {
  const result = await revenueService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Revenue created successfully',
    result
  });
}

async function getRevenueList(req: Request, res: Response) {
  const result = await revenueService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailRevenue(req: Request, res: Response) {
  const result = await revenueService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateRevenue(req: Request, res: Response) {
  await revenueService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Revenue updated successfully'
  });
}

async function destroyRevenue(req: Request, res: Response) {
  await revenueService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Revenue deleted successfully'
  });
}

async function importRevenue(req: Request, res: Response) {
  await revenueService.importRevenue(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Revenue imported successfully'
  });
}

async function exportTemplate(_req: Request, res: Response) {
  const buffer = await revenueService.exportTemplate();
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="template-revenue.csv"');
  return void res.send(buffer);
}

export default {
  createRevenue,
  getRevenueList,
  getDetailRevenue,
  updateRevenue,
  destroyRevenue,
  importRevenue,
  exportTemplate
};
