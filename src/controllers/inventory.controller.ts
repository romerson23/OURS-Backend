import inventoryService from '@src/services/inventory.service';
import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';

async function createInventory(req: Request, res: Response) {
  const result = await inventoryService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Inventory created successfully',
    result
  });
}

async function getInventoryList(req: Request, res: Response) {
  const result = await inventoryService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailInventory(req: Request, res: Response) {
  const result = await inventoryService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateInventory(req: Request, res: Response) {
  await inventoryService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Inventory updated successfully'
  });
}

async function destroyInventory(req: Request, res: Response) {
  await inventoryService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Inventory deleted successfully'
  });
}

export default {
  createInventory,
  getInventoryList,
  getDetailInventory,
  updateInventory,
  destroyInventory
};
