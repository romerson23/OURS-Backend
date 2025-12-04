import permissionService from '@src/services/permission.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function getPermissionList(req: Request, res: Response) {
  const result = await permissionService.getList();
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

export default {
  getPermissionList
};
