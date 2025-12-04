import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';
import branchService from '@src/services/branch.service';

async function create(req: Request, res: Response) {
  const result = await branchService.store(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Branch created successfully',
    result: result
  });
}

async function getBranchList(req: Request, res: Response) {
  const { data } = await branchService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result: data
  });
}

async function getDetailBranch(req: Request, res: Response) {
  const result = await branchService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function update(req: Request, res: Response) {
  await branchService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Branch updated successfully'
  });
}

async function remove(req: Request, res: Response) {
  await branchService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Branch deleted successfully'
  });
}

async function getUserBranchList(req: Request, res: Response) {
  const { data } = await branchService.getUserBranch(req, res);
  HttpResponse.success(res, {
    statusCode: 200,
    result: data
  });
}

export default {
  create,
  getBranchList,
  getDetailBranch,
  update,
  remove,
  getUserBranchList
};
