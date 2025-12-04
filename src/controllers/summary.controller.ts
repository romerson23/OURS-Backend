import summaryService from '@src/services/summary.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function getSummary(req: Request, res: Response) {
  const result = await summaryService.getSummary(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getEsbSummary(req: Request, res: Response) {
  const result = await summaryService.getEsbSummary(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getSummaryV2(req: Request, res: Response) {
  const result = await summaryService.getSummaryV2(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

export default {
  getSummary,
  getEsbSummary,
  getSummaryV2
};
