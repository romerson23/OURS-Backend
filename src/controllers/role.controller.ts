import roleService from '@src/services/role.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createRole(req: Request, res: Response) {
  const result = await roleService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Role created successfully',
    result
  });
}

async function getRoleList(req: Request, res: Response) {
  const result = await roleService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getRoleDetail(req: Request, res: Response) {
  const result = await roleService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateRole(req: Request, res: Response) {
  await roleService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Role updated successfully'
  });
}

async function destroyRole(req: Request, res: Response) {
  await roleService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Role deleted successfully'
  });
}

export default {
  createRole,
  getRoleList,
  getRoleDetail,
  updateRole,
  destroyRole
};
