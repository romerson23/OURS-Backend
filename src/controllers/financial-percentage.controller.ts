import financialPercentageService from '@src/services/financial-percentage.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createPercentage(req: Request, res: Response) {
  const result = await financialPercentageService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Financial percentage created successfully',
    result
  });
}

async function getPercentageList(req: Request, res: Response) {
  const result = await financialPercentageService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailPercentage(req: Request, res: Response) {
  const result = await financialPercentageService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updatePercentage(req: Request, res: Response) {
  await financialPercentageService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Financial percentage updated successfully'
  });
}

async function destroyPercentage(req: Request, res: Response) {
  await financialPercentageService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Financial percentage deleted successfully'
  });
}

export default {
  createPercentage,
  getPercentageList,
  getDetailPercentage,
  updatePercentage,
  destroyPercentage
};
