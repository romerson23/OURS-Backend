import esbRecordService from '@src/services/esb-record.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createRecord(req: Request, res: Response) {
  const result = await esbRecordService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'ESB record created successfully',
    result
  });
}

async function getRecordList(req: Request, res: Response) {
  const result = await esbRecordService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailRecord(req: Request, res: Response) {
  const result = await esbRecordService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateRecord(req: Request, res: Response) {
  await esbRecordService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'ESB record updated successfully'
  });
}

async function destroyRecord(req: Request, res: Response) {
  await esbRecordService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'ESB record deleted successfully'
  });
}

async function migrateBranch(req: Request, res: Response) {
  await esbRecordService.migrateBranch(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'ESB record migrated successfully'
  });
}

export default {
  createRecord,
  getRecordList,
  getDetailRecord,
  updateRecord,
  destroyRecord,
  migrateBranch
};
