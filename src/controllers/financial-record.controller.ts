import financialRecordService from '@src/services/financial-record.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createRecord(req: Request, res: Response) {
  const result = await financialRecordService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Financial record created successfully',
    result
  });
}

async function getRecordList(req: Request, res: Response) {
  const result = await financialRecordService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailRecord(req: Request, res: Response) {
  const result = await financialRecordService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateRecord(req: Request, res: Response) {
  await financialRecordService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Financial record updated successfully'
  });
}

async function destroyRecord(req: Request, res: Response) {
  await financialRecordService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Financial record deleted successfully'
  });
}

async function getBaseRecordList(req: Request, res: Response) {
  const result = await financialRecordService.getBasedList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getRecordListForExpense(req: Request, res: Response) {
  const result = await financialRecordService.getListForExpense(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function exportRecord(req: Request, res: Response) {
  const result = await financialRecordService.exportRecord(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function migrateBranch(req: Request, res: Response) {
  await financialRecordService.migrateBranch(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Financial record migrated successfully'
  });
}

async function generateJson(req: Request, res: Response) {
  const result = await financialRecordService.generateJson(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result,
    message: 'Financial record json generated successfully'
  });
}

export default {
  createRecord,
  getRecordList,
  getDetailRecord,
  updateRecord,
  destroyRecord,
  getBaseRecordList,
  getRecordListForExpense,
  exportRecord,
  migrateBranch,
  generateJson
};
