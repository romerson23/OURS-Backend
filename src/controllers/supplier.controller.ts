import supplierService from '@src/services/supplier.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createSupplier(req: Request, res: Response) {
  const result = await supplierService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Supplier created successfully',
    result
  });
}

async function getSupplierList(req: Request, res: Response) {
  const result = await supplierService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailSupplier(req: Request, res: Response) {
  const result = await supplierService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateSupplier(req: Request, res: Response) {
  await supplierService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Supplier updated successfully'
  });
}

async function destroySupplier(req: Request, res: Response) {
  await supplierService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Supplier deleted successfully'
  });
}

export default {
  createSupplier,
  getSupplierList,
  getDetailSupplier,
  updateSupplier,
  destroySupplier
};
