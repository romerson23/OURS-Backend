import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';
import esbService from '@src/services/esb.service';

async function getEsbProducts(req: Request, res: Response) {
  const result = await esbService.getProductList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getEsbSales(req: Request, res: Response) {
  const result = await esbService.getSaleList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getEsbBranch(req: Request, res: Response) {
  const result = await esbService.getBranchList();
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getEsbGeneralLedger(req: Request, res: Response) {
  const result = await esbService.getGeneralLedger(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getGeneralLedgerSummary(req: Request, res: Response) {
  const result = await esbService.getGeneralLedgerSummary(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getGeneralLedgerSummaryV2(req: Request, res: Response) {
  const result = await esbService.getGeneralLedgerSummaryV2(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getGeneralLedgerSummaryV3(req: Request, res: Response) {
  const result = await esbService.getGeneralLedgerSummaryV3(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

export default {
  getEsbProducts,
  getEsbSales,
  getEsbBranch,
  getEsbGeneralLedger,
  getGeneralLedgerSummary,
  getGeneralLedgerSummaryV2,
  getGeneralLedgerSummaryV3
};
