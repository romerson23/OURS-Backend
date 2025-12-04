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
  amount: z.number().min(1, 'Is required'),
  date: z.string().date(),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
  financial_record_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const updateValidation = z.object({
  amount: z.number().min(1, 'Is required')
});

type ImportValidation = z.infer<typeof importValidation>;
type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;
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
    'income'
  );

  const todayRevenue = await financialTransactionRepository.findOne({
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

  if (todayRevenue)
    throw new ResponseError(
      400,
      `Revenue has already been created for ${useDayjs(parsedBody?.date).format('MMMM DD, YYYY')}`
    );

  const revenue = new FinancialTransaction();
  revenue.amount = parsedBody?.amount as number;
  revenue.type = 'income';
  revenue.date = parsedBody?.date as unknown as Date;
  revenue.branch = branch;
  revenue.financial_record = financialRecord;
  const result = await financialTransactionRepository.save(revenue);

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

  const limitedRevenueRows = await financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .subQuery()
    .createQueryBuilder()
    .from(FinancialTransaction, 'financial_transactions')
    .select('financial_transactions.id')
    .where(
      'financial_transactions.type = "income" AND financial_transactions.branch_id = :branch_id'.concat(
        range && opt ? ' AND CONVERT(financial_transactions.date, DATE) IN (:dates)' : ''
      ),
      {
        branch_id: Number(branch_id ?? 0),
        dates
      }
    )
    .getMany();

  const revenueIds = limitedRevenueRows.map((v) => v.id);

  const queryBuilder = financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .leftJoinAndSelect('financial_transactions.branch', 'branches')
    .leftJoinAndSelect('financial_transactions.financial_record', 'financial_records')
    .leftJoinAndSelect('financial_records.financial_category', 'financial_categories');

  if (revenueIds.length > 0) {
    queryBuilder.andWhere(
      'financial_transactions.id IN (:revenueIds) AND (financial_records.name LIKE :name OR financial_categories.name LIKE :name) AND branches.id = :branch_id AND financial_records.branch_id = :branch_id',
      {
        revenueIds,
        name: `%${search}%`,
        branch_id: Number(branch_id ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [revenues, count] = await queryBuilder
    .limit(limit)
    .offset(offset)
    .orderBy(String(req.query.col ?? 'financial_transactions.id'), direction)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: revenues.map((v) => ({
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
  const revenue = await financialTransactionRepository.getRevenue(Number(req.params.id));

  const data = {
    id: revenue.id,
    name: revenue.financial_record.name,
    category: revenue.financial_record.financial_category.name,
    amount: Number(revenue.amount),
    branch: revenue.branch.name,
    date: revenue.date,
    created_at: revenue.created_at,
    updated_at: revenue.updated_at
  };

  return data;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const revenue = await financialTransactionRepository.getRevenue(Number(req.params.id));

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    revenue.amount = parsedBody?.amount as number;
    await financialTransactionRepository.save(revenue);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { revenue_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(revenue_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Revenue ID is not valid');

  await financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .delete()
    .where(`financial_transactions.id IN (${validateIds.data}) AND financial_transactions.type = 'income'`)
    .execute();
}

async function importRevenue(req: Request) {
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
    throw new ResponseError(400, 'Invalid column header');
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
        `financial_records.id IN (:record_id)
          AND financial_records.branch_id = :branch_id
          AND branches.id = :branch_id
          AND financial_categories.type = 'income'`,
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

    const revenues = await queryRunner.manager
      .createQueryBuilder()
      .select('financial_transactions')
      .from(FinancialTransaction, 'financial_transactions')
      .leftJoin('financial_transactions.branch', 'branches')
      .leftJoinAndSelect('financial_transactions.financial_record', 'financial_records')
      .where(
        `
          financial_transactions.financial_record_id IN (:record_id)
          AND financial_transactions.type = 'income'
          AND financial_transactions.branch_id = :branch_id
          AND branches.id = :branch_id
        `,
        {
          record_id: recordIds,
          branch_id: branch.id
        }
      )
      .getMany();

    const existingRevenues = rows.reduce((prev: FinancialTransaction[], curr) => {
      const revenue = revenues.find(
        (r) =>
          r.financial_record.id === Number(curr.record_id) && useDayjs(r.date).isSame(useDayjs(curr.date))
      );
      if (revenue) {
        prev.push(revenue);
      }

      return prev;
    }, []);

    if (existingRevenues.length > 0) {
      await queryRunner.manager
        .createQueryBuilder()
        .from(FinancialTransaction, 'financial_transactions')
        .delete()
        .where('financial_transactions.id IN (:deleteIds) ', {
          deleteIds: existingRevenues.map((v) => v.id)
        })
        .execute();
    }

    const newRevenues: Omit<FinancialTransaction, 'created_at' | 'updated_at' | 'id'>[] = [];
    rows.forEach((row) => {
      const record = records.find((r) => r.id === Number(row.record_id));
      if (!record) return;
      const tx = new FinancialTransaction();
      tx.amount = Number(row.amount);
      tx.branch = branch;
      tx.type = 'income';
      tx.financial_record = record;
      tx.date = useDayjs(row.date).toDate();
      newRevenues.push(tx);
    });

    await queryRunner.manager.insert(FinancialTransaction, newRevenues);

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

export default {
  create,
  getList,
  getDetail,
  update,
  destroy,
  importRevenue,
  exportTemplate
};
