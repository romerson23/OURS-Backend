import profiteNLossService from '@src/services/profite-n-loss.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function getPNL(req: Request, res: Response) {
  const result = await profiteNLossService.getPNL(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getPNLV2(req: Request, res: Response) {
  const result = await profiteNLossService.getPNLV2(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getPNLV3(req: Request, res: Response) {
  const result = await profiteNLossService.getPNLV3(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function exportPNL(req: Request, res: Response) {
  const result = await profiteNLossService.exportPNL(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

export default {
  getPNL,
  getPNLV2,
  getPNLV3,
  exportPNL
};
