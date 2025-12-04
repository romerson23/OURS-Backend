import productCategoryService from '@src/services/product-category.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createCategory(req: Request, res: Response) {
  const result = await productCategoryService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Product category created successfully',
    result
  });
}

async function getCategoryList(req: Request, res: Response) {
  const result = await productCategoryService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailCategory(req: Request, res: Response) {
  const result = await productCategoryService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateCategory(req: Request, res: Response) {
  await productCategoryService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Product category updated successfully'
  });
}

async function destroyCategory(req: Request, res: Response) {
  await productCategoryService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Product category deleted successfully'
  });
}

export default {
  createCategory,
  getCategoryList,
  getDetailCategory,
  updateCategory,
  destroyCategory
};
