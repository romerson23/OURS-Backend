import profileService from '@src/services/profile.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function getProfile(req: Request, res: Response) {
  const result = await profileService.getProfile(res);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function update(req: Request, res: Response) {
  await profileService.update(req, res);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Profile updated successfully'
  });
}

export default {
  getProfile,
  update
};
