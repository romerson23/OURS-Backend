import HttpResponse from '@src/utils/response';
import type { Request, Response } from 'express';
import expenseService from '@src/services/expense.service';

async function createExpense(req: Request, res: Response) {
  const result = await expenseService.create(req);
  HttpResponse.success(res, {
    statusCode: 201,
    message: 'Expense created successfully',
    result
  });
}

async function getExpenseList(req: Request, res: Response) {
  const result = await expenseService.getList(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function getDetailExpense(req: Request, res: Response) {
  const result = await expenseService.getDetail(req);
  HttpResponse.success(res, {
    statusCode: 200,
    result
  });
}

async function updateExpense(req: Request, res: Response) {
  await expenseService.update(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Expense updated successfully'
  });
}

async function destroyExpense(req: Request, res: Response) {
  await expenseService.destroy(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Expense deleted successfully'
  });
}

async function importExpense(req: Request, res: Response) {
  await expenseService.importExpense(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Expense imported successfully'
  });
}

async function exportTemplate(_req: Request, res: Response) {
  const buffer = await expenseService.exportTemplate();
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="template-revenue.csv"');
  return void res.send(buffer);
}

async function massStoreExpense(req: Request, res: Response) {
  await expenseService.massStore(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Expense stored successfully'
  });
}

async function migrateBranch(req: Request, res: Response) {
  await expenseService.migrateBranch(req);
  HttpResponse.success(res, {
    statusCode: 200,
    message: 'Expense migrated successfully'
  });
}

export default {
  createExpense,
  getExpenseList,
  getDetailExpense,
  updateExpense,
  destroyExpense,
  importExpense,
  exportTemplate,
  massStoreExpense,
  migrateBranch
};
