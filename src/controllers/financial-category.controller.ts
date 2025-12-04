import financialCategoryService from '@src/services/financial-category.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createCategory(req: Request, res: Response) {
  const result = await financialCategoryService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Financial category created successfully',
    result
  });
}

async function getCategoryList(req: Request, res: Response) {
  const result = await financialCategoryService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailCategory(req: Request, res: Response) {
  const result = await financialCategoryService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateCategory(req: Request, res: Response) {
  await financialCategoryService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Financial category updated successfully'
  });
}

async function destroyCategory(req: Request, res: Response) {
  await financialCategoryService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Financial category deleted successfully'
  });
}

async function migrateBranch(req: Request, res: Response) {
  await financialCategoryService.migrateBranch(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Financial category migrated successfully'
  });
}

export default {
  createCategory,
  getCategoryList,
  getDetailCategory,
  updateCategory,
  destroyCategory,
  migrateBranch
};
