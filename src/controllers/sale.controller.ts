import saleService from '@src/services/sale.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createSale(req: Request, res: Response) {
  const result = await saleService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Sale created successfully',
    result
  });
}

async function getSaleList(req: Request, res: Response) {
  const result = await saleService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailSale(req: Request, res: Response) {
  const result = await saleService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateSale(req: Request, res: Response) {
  await saleService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Sale updated successfully'
  });
}

async function destroySale(req: Request, res: Response) {
  await saleService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Sale deleted successfully'
  });
}

async function exportSale(req: Request, res: Response) {
  const result = await saleService.exportSale(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

export default {
  createSale,
  getSaleList,
  getDetailSale,
  updateSale,
  destroySale,
  exportSale
};
