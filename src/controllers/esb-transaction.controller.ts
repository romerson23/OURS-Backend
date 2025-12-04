import esbTransactionService from '@src/services/esb-transaction.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function getTransactionList(req: Request, res: Response) {
  const result = await esbTransactionService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function syncESB(req: Request, res: Response) {
  await esbTransactionService.syncGeneralLedger(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'ESB General ledger syncronized successfully'
  });
}

export default {
  getTransactionList,
  syncESB
};
