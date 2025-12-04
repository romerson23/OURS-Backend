import businessIntelligenceService from '@src/services/business-intelligence.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function ask(req: Request, res: Response) {
  const result = await businessIntelligenceService.askQuestion(req.body.question, res);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'OK',
    result
  });
}

async function getChats(req: Request, res: Response) {
  const result = await businessIntelligenceService.getChats(req, res);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

export default {
  ask,
  getChats
};
