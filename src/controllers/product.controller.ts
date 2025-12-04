import productService from '@src/services/product.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createProduct(req: Request, res: Response) {
  const result = await productService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Product created successfully',
    result
  });
}

async function getProductList(req: Request, res: Response) {
  const result = await productService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailProduct(req: Request, res: Response) {
  const result = await productService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateProduct(req: Request, res: Response) {
  await productService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Product updated successfully'
  });
}

async function destroyProduct(req: Request, res: Response) {
  await productService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Product deleted successfully'
  });
}

export default {
  createProduct,
  getProductList,
  getDetailProduct,
  updateProduct,
  destroyProduct
};
