import promotionService from '@src/services/promotion.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createPromotion(req: Request, res: Response) {
  const result = await promotionService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Promotion created successfully',
    result
  });
}

async function getPromotionList(req: Request, res: Response) {
  const result = await promotionService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailPromotion(req: Request, res: Response) {
  const result = await promotionService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updatePromotion(req: Request, res: Response) {
  await promotionService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Promotion updated successfully'
  });
}

async function destroyPromotion(req: Request, res: Response) {
  await promotionService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Promotion deleted successfully'
  });
}

export default {
  createPromotion,
  getPromotionList,
  getDetailPromotion,
  updatePromotion,
  destroyPromotion
};
