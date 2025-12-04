import passwordService from '@src/services/password.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function changePassword(req: Request, res: Response) {
  await passwordService.changePassword(req, res);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Password updated successfully'
  });
}

async function forgotPassword(req: Request, res: Response) {
  await passwordService.forgotPassword(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Reset password instruction has been sent, please check your email!'
  });
}

async function resetPassword(req: Request, res: Response) {
  await passwordService.resetPassword(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Password reset successfully'
  });
}

export default {
  changePassword,
  forgotPassword,
  resetPassword
};
