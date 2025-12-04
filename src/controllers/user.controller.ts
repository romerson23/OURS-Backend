import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';
import userService from '@src/services/user.service';

async function createUser(req: Request, res: Response) {
  const result = await userService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'User created successfully',
    result
  });
}

async function getUserList(req: Request, res: Response) {
  const result = await userService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailUser(req: Request, res: Response) {
  const result = await userService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateUser(req: Request, res: Response) {
  await userService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'User updated successfully'
  });
}

async function destroyUser(req: Request, res: Response) {
  await userService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'User deleted successfully'
  });
}

export default {
  createUser,
  getUserList,
  getDetailUser,
  updateUser,
  destroyUser
};
