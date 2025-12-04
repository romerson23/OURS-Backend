import dataSource from '@src/db/data-source';
import { FinancialRecord } from '@src/db/entities/financial_record.entity';
import { FinancialTransaction } from '@src/db/entities/financial_transaction.entity';
import ResponseError from '@src/error';
import type { DateOptions } from '@src/utils/date';
import { filterOptions, getDates, isValidDate } from '@src/utils/date';
import { useDayjs } from '@src/utils/dayjs';
import { parseCSV } from '@src/utils/file';
import { buildPaginationParams } from '@src/utils/pagination';
import { validateUploadedFile } from '@src/utils/uploader';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';
import * as csv from 'fast-csv';
import branchRepository from '@src/repositories/branch.repository';
import financialTransactionRepository from '@src/repositories/financial-transaction.repository';
import financialRecordRepository from '@src/repositories/financial-record.repository';

const importValidation = z.object({
  branch_id: z.coerce.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const storeValidation = z.object({
  amount: z.number().default(0),
  date: z.string().date(),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
  financial_record_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const updateValidation = z.object({
  amount: z.number().min(1, 'Is required')
});

const massStoreValidation = z.object({
  amount: z.number().default(0),
  start_date: z.string().date(),
  end_date: z.string().date(),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
  financial_record_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const migrateBranchValidation = z.object({
  previous_branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
  targeted_branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

type ImportValidation = z.infer<typeof importValidation>;
type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;
type MassStoreValidation = z.infer<typeof massStoreValidation>;
type MigrateBranchValidation = z.infer<typeof migrateBranchValidation>;
type Row = {
  record_id: string;
  date: string;
  amount: string;
};

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);
  const financialRecord = await financialRecordRepository.getByIdAndType(
    parsedBody?.financial_record_id as number,
    'expense'
  );

  const todayExpense = await financialTransactionRepository.findOne({
    where: {
      date: parsedBody?.date as unknown as Date,
      branch: {
        id: branch.id
      },
      financial_record: {
        id: financialRecord.id
      }
    }
  });

  if (todayExpense)
    throw new ResponseError(
      400,
      `Expense has already been created for ${useDayjs(parsedBody?.date).format('MMMM DD, YYYY')}`
    );

  const expense = new FinancialTransaction();
  expense.amount = parsedBody?.amount as number;
  expense.type = 'expense';
  expense.date = parsedBody?.date as unknown as Date;
  expense.branch = branch;
  expense.financial_record = financialRecord;
  const result = await financialTransactionRepository.save(expense);

  const data = {
    id: result.id,
    amount: result.amount,
    date: result.date,
    created_at: result.created_at,
    updated_at: result.updated_at
  };

  return data;
}

async function getList(req: Request) {
  const { page, limit, offset, direction, search } = buildPaginationParams(req);
  const { branch_id, range, start_date, end_date } = req.query;
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : '') as DateOptions;

  if (
    opt === 'custom' &&
    (!isValidDate(start_date) ||
      !isValidDate(end_date) ||
      !useDayjs(end_date as string).isSameOrAfter(start_date as string))
  ) {
    throw new ResponseError(400, 'Invalid date range');
  }

  const dates =
    opt !== 'custom'
      ? getDates(opt)
      : getDates(opt, { startDate: String(start_date), endDate: end_date as string });

  const limitedExpenseRows = await financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .subQuery()
    .createQueryBuilder()
    .from(FinancialTransaction, 'financial_transactions')
    .select('financial_transactions.id')
    .where(
      'financial_transactions.type = "expense" AND financial_transactions.branch_id = :branch_id'.concat(
        range && opt ? ' AND CONVERT(financial_transactions.date, DATE) IN (:dates)' : ''
      ),
      {
        branch_id: Number(branch_id ?? 0),
        dates
      }
    )

    .getMany();

  const expenseIds = limitedExpenseRows.map((v) => v.id);

  const queryBuilder = financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .leftJoinAndSelect('financial_transactions.branch', 'branches')
    .leftJoinAndSelect('financial_transactions.financial_record', 'financial_records')
    .leftJoinAndSelect('financial_records.financial_category', 'financial_categories');

  if (expenseIds.length > 0) {
    queryBuilder.andWhere(
      'financial_transactions.id IN (:expenseIds) AND (financial_records.name LIKE :name OR financial_categories.name LIKE :name) AND branches.id = :branch_id AND financial_records.branch_id = :branch_id',
      {
        expenseIds,
        name: `%${search}%`,
        branch_id: Number(branch_id ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [expenses, count] = await queryBuilder
    .limit(limit)
    .offset(offset)
    .orderBy(String(req.query.col ?? 'financial_transactions.id'), direction)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: expenses.map((v) => ({
      id: v.id,
      name: v.financial_record.name,
      category: v.financial_record.financial_category.name,
      amount: Number(v.amount),
      date: v.date,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const expense = await financialTransactionRepository.getExpense(Number(req.params.id));
  const data = {
    id: expense.id,
    name: expense.financial_record.name,
    category: expense.financial_record.financial_category.name,
    amount: Number(expense.amount),
    branch: expense.branch.name,
    date: expense.date,
    created_at: expense.created_at,
    updated_at: expense.updated_at
  };

  return data;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const expense = await financialTransactionRepository.getExpense(Number(req.params.id));

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    expense.amount = parsedBody?.amount as number;
    await financialTransactionRepository.save(expense);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { expense_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(expense_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Expense ID is not valid');

  await financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .delete()
    .where(`financial_transactions.id IN (${validateIds.data}) AND financial_transactions.type = 'expense'`)
    .execute();
}

async function importExpense(req: Request) {
  const parsedBody = useValidator<ImportValidation>({
    data: req.body,
    schema: importValidation
  });

  const validatedFile = validateUploadedFile(req.file as Express.Multer.File, {
    mimes: ['text/csv'],
    required: true
  });

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);
  let rows = await parseCSV<Row>(validatedFile, { headers: true });
  rows = [...new Set(rows.map((v) => JSON.stringify(v)))].map((i) => JSON.parse(i));
  const fields = new Set(['record_id', 'date', 'amount']);
  if (rows.length > 0 && !Object.keys(rows[0]).every((v) => fields.has(v))) {
    throw new ResponseError(400, 'Invalid column column');
  }
  const rowIds = rows.map((v) => v.record_id);

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const records = await queryRunner.manager
      .createQueryBuilder()
      .select('financial_records')
      .from(FinancialRecord, 'financial_records')
      .leftJoinAndSelect('financial_records.financial_category', 'financial_categories')
      .leftJoin('financial_records.branch', 'branches')
      .where(
        `
          financial_records.id IN (:record_id) 
          AND financial_records.branch_id = :branch_id 
          AND branches.id = :branch_id 
          AND financial_categories.type = 'expense'
        `,
        {
          record_id: rowIds,
          branch_id: branch.id
        }
      )
      .getMany();

    if (records.length <= 0) {
      throw new ResponseError(400, 'No data can be imported');
    }

    const recordIds = records.map((v) => v.id);

    const expenses = await queryRunner.manager
      .createQueryBuilder()
      .select('financial_transactions')
      .from(FinancialTransaction, 'financial_transactions')
      .leftJoin('financial_transactions.branch', 'branches')
      .leftJoinAndSelect('financial_transactions.financial_record', 'financial_records')
      .where(
        `financial_transactions.financial_record_id IN (:record_id)
          AND financial_transactions.type = 'expense'
          AND financial_transactions.branch_id = :branch_id
          AND branches.id = :branch_id`,
        {
          record_id: recordIds,
          branch_id: branch.id
        }
      )
      .getMany();

    const existingExpenses = rows.reduce((prev: FinancialTransaction[], curr) => {
      const expense = expenses.find(
        (r) =>
          r.financial_record.id === Number(curr.record_id) && useDayjs(r.date).isSame(useDayjs(curr.date))
      );
      if (expense) {
        prev.push(expense);
      }

      return prev;
    }, []);

    if (existingExpenses.length > 0) {
      await queryRunner.manager
        .createQueryBuilder()
        .from(FinancialTransaction, 'financial_transactions')
        .delete()
        .where('financial_transactions.id IN (:deleteIds) ', {
          deleteIds: existingExpenses.map((v) => v.id)
        })
        .execute();
    }

    const newExpenses: Omit<FinancialTransaction, 'created_at' | 'updated_at' | 'id'>[] = [];
    rows.forEach((row) => {
      const record = records.find((r) => r.id === Number(row.record_id));
      if (!record) return;
      const tx = new FinancialTransaction();
      tx.amount = Number(row.amount);
      tx.branch = branch;
      tx.type = 'expense';
      tx.financial_record = record;
      tx.date = useDayjs(row.date).toDate();
      newExpenses.push(tx);
    });

    await queryRunner.manager.insert(FinancialTransaction, newExpenses);

    await queryRunner.commitTransaction();
    return true;
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function exportTemplate() {
  const rows = [
    { record_id: 1, date: '2024/11/10', amount: 10000 },
    { record_id: 2, date: '2024/11/10', amount: 20000 },
    { record_id: 3, date: '2024/11/10', amount: 35000 }
  ];

  const csvStream = await csv.writeToBuffer(rows, { headers: true });

  return csvStream;
}

async function massStore(req: Request) {
  const parsedBody = useValidator<MassStoreValidation>({
    data: req.body,
    schema: massStoreValidation
  });

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);
  const financialRecord = await financialRecordRepository.getByIdAndType(
    parsedBody.financial_record_id,
    'expense'
  );

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const existingExpenses = await queryRunner.manager
      .createQueryBuilder()
      .select('financial_transactions.id')
      .from(FinancialTransaction, 'financial_transactions')
      .leftJoin('financial_transactions.branch', 'branches')
      .where(
        `financial_transactions.date BETWEEN :start_date AND :end_date
            AND financial_transactions.type = 'expense'
            AND financial_transactions.financial_record_id = :financial_record_id
            AND financial_transactions.branch_id = :branch_id
            AND branches.id = :branch_id`,
        {
          start_date: parsedBody.start_date,
          end_date: parsedBody.end_date,
          branch_id: branch.id,
          financial_record_id: financialRecord.id
        }
      )
      .getMany();

    const dates = getDates('custom', {
      startDate: parsedBody.start_date,
      endDate: parsedBody.end_date
    });

    if (existingExpenses.length > 0) {
      const existingExpenseIds = existingExpenses.map((exp) => exp.id);
      await financialTransactionRepository
        .createQueryBuilder('financial_transactions')
        .delete()
        .where(
          'financial_transactions.id IN (:existingExpenseIds) AND financial_transactions.type = "expense"',
          {
            existingExpenseIds
          }
        )
        .execute();
    }

    const newExpenses: FinancialTransaction[] = [];

    for (const date of dates) {
      const exp = new FinancialTransaction();
      exp.amount = parsedBody.amount;
      exp.branch = branch;
      exp.type = 'expense';
      exp.financial_record = financialRecord;
      exp.date = useDayjs(date).toDate();
      newExpenses.push(exp);
    }

    await queryRunner.manager.insert(FinancialTransaction, newExpenses);

    await queryRunner.commitTransaction();

    return true;
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function migrateBranch(req: Request) {
  const parsedBody = useValidator<MigrateBranchValidation>({
    data: req.body,
    schema: migrateBranchValidation
  });

  const previousBranch = await branchRepository.getById(parsedBody.previous_branch_id);
  const targetedBranch = await branchRepository.getById(parsedBody.targeted_branch_id);

  const rows = await financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .leftJoin('financial_transactions.branch', 'branches')
    .where(
      'financial_transactions.type = "expense" AND financial_transactions.branch_id = :previousBranchId',
      {
        previousBranchId: previousBranch.id
      }
    )
    .cache(3000)
    .getMany();

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  try {
    const expenses: FinancialTransaction[] = [];
    rows.forEach((exp) => {
      const expense = financialTransactionRepository.create({
        ...exp,
        branch: targetedBranch
      });

      expenses.push(expense);
    });

    await queryRunner.manager.upsert(FinancialTransaction, expenses, { conflictPaths: ['id'] });

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy,
  importExpense,
  exportTemplate,
  massStore,
  migrateBranch
};
