import { esbCredentials, GET_GENERAL_LEDGER_URL } from '@src/constants';
import dataSource from '@src/db/data-source';
import { ESBRecord } from '@src/db/entities/esb_record.entity';
import { ESBTransaction } from '@src/db/entities/esb_transaction.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import esbRecordRepository from '@src/repositories/esb-record.repository';
import esbTransactionRepository from '@src/repositories/esb-transaction.repository';
import { processBatchedRequests } from '@src/utils/batch-request';
import { type DateOptions, filterOptions, getDates, isValidDate } from '@src/utils/date';
import { useDayjs } from '@src/utils/dayjs';
import { parseToNumber, toArray } from '@src/utils/helpers';
import { buildPaginationParams } from '@src/utils/pagination';
import { useRedisClient } from '@src/utils/redis';
import { doRequest } from '@src/utils/request';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const syncSchema = z
  .object({
    range: z.enum(filterOptions, { message: 'Is not valid' }),
    start_date: z.string().date().optional(),
    end_date: z.string().date().optional(),
    branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
  })
  .superRefine((values, ctx) => {
    if (values.range === 'custom' && !values.start_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Is required',
        path: ['start_date']
      });
    }

    if (values.range === 'custom' && !values.end_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Is required',
        path: ['end_date']
      });
    }
  });

type SyncSchema = z.infer<typeof syncSchema>;

async function getList(req: Request) {
  const { page, limit, offset, direction, search } = buildPaginationParams(req);
  const { branch_id, type, range, start_date, end_date } = req.query;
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

  const limitedExpenseRows = await esbTransactionRepository
    .createQueryBuilder('esb_transactions')
    .subQuery()
    .createQueryBuilder()
    .from(ESBTransaction, 'esb_transactions')
    .select('esb_transactions.id')
    .where(
      'esb_transactions.branch_id = :branch_id'.concat(
        range && opt ? ' AND CONVERT(esb_transactions.date, DATE) IN (:dates)' : '',
        typeof type !== 'undefined' ? ' AND esb_transactions.type = :type' : ''
      ),
      {
        branch_id: Number(branch_id ?? 0),
        dates,
        type
      }
    )

    .getMany();

  const txIds = limitedExpenseRows.map((v) => v.id);

  const queryBuilder = esbTransactionRepository
    .createQueryBuilder('esb_transactions')
    .leftJoinAndSelect('esb_transactions.branch', 'branches')
    .leftJoinAndSelect('esb_transactions.esb_record', 'esb_records')
    .leftJoinAndSelect('esb_records.financial_category', 'financial_categories');

  if (txIds.length > 0) {
    queryBuilder.andWhere(
      'esb_transactions.id IN (:txIds) AND (esb_records.name LIKE :name OR financial_categories.name LIKE :name) AND branches.id = :branch_id AND esb_records.branch_id = :branch_id',
      {
        txIds,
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
    .orderBy(String(req.query.col ?? 'esb_transactions.id'), direction)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: expenses.map((v) => ({
      id: v.id,
      name: v.esb_record.name,
      category: v.esb_record.financial_category.name,
      amount: Number(v.amount),
      date: v.date,
      type: v.type,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function syncGeneralLedger(req: Request) {
  const parsedBody = useValidator<SyncSchema>({
    data: req.body,
    schema: syncSchema
  });
  const opt = filterOptions.indexOf(parsedBody.range) !== -1 ? parsedBody.range : 'last_week';
  const dates = getDates(opt, {
    startDate: parsedBody.start_date as string,
    endDate: parsedBody.end_date as string
  });

  if (dates.length > 31) {
    throw new ResponseError(400, 'Please select date range with a maximum of 31 days ');
  }

  const branch = await branchRepository.getById(parsedBody.branch_id);

  // Limit request for 5 minutes per request
  const timeoutKey = `user:timeout-sync-esb:${req.clientIp}:branch-${branch.id}`;
  const timeout = await useRedisClient.getData(timeoutKey);
  if (typeof timeout === 'string') {
    throw new ResponseError(
      429,
      'You are in the cooling period for esb data syncronization, please wait a moment'
    );
  }

  const esbCred = esbCredentials.find((v) => v.code === branch.esb_account_code);

  if (!esbCred) {
    throw new ResponseError(400, 'Invalid ESB Credential');
  }

  const esbRecords = await esbRecordRepository
    .createQueryBuilder('esb_records')
    .createQueryBuilder()
    .from(ESBRecord, 'esb_records')
    .select('esb_records')
    .leftJoinAndSelect('esb_records.branch', 'branches')
    .where('esb_records.branch_id = :branch_id AND branches.id = :branch_id', {
      branch_id: parsedBody.branch_id
    })
    .getMany();

  if (esbRecords.length <= 0) {
    throw new ResponseError(400, 'No data can be sync');
  }

  const esbRecordIds = esbRecords.map((rec) => rec.id);
  const accountNumbers = new Set(esbRecords.map((rec) => rec.account_number));

  const mappedQuery = esbRecords.map((rec) => ({
    accountCode: rec.branch.esb_account_code,
    accountNo: rec.account_number,
    costCenter: 'Yes',
    branchCode: rec.branch.esb_branch_code,
    limit: 9999
  }));

  const requestFunctions = dates.reduce<(() => Promise<any>)[]>((prev, curr) => {
    for (const q of mappedQuery) {
      prev.push(() =>
        doRequest({
          url: GET_GENERAL_LEDGER_URL,
          method: 'GET',
          query: {
            startPeriod: curr,
            endPeriod: curr,
            ...q
          },
          headers: {
            Authorization: `Bearer ${esbCred.apiKey}`
          }
        })
      );
    }
    return prev;
  }, []);

  // Execute batched requests
  const batchSize = 8; // Adjust based on API rate limits
  const delayBetweenBatches = 300; // ms

  const results = await processBatchedRequests(requestFunctions, batchSize, delayBetweenBatches);

  // Separate successful and failed requests
  const successfulResults = results
    .filter((result): result is PromiseFulfilledResult<any> => result.status === 'fulfilled')
    .map((result) => result.value);

  const failedResults = results
    .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    .map((result) => result.reason);

  // Log failed requests for debugging
  if (failedResults.length > 0) {
    throw new ResponseError(504, 'Request timed out while sync data from esb, please try again later');
  }

  const data = successfulResults
    .map((item) =>
      toArray(toArray(item.result.data)[0]?.journalDetail)
        .map((row) => ({
          accountNo: row?.accountNo,
          accountDescription: row?.accountDescription,
          debitAmount: row?.debitAmount,
          creditAmount: row?.creditAmount,
          balance: row?.balance,
          date: row.journalDate,
          transactionType: row.transactionType
        }))
        .filter((v) => accountNumbers.has(v.accountNo) && v.transactionType !== 'Opening Balance')
    )
    .flat(2);

  const existingTx = await esbTransactionRepository
    .createQueryBuilder('esb_transactions')
    .leftJoinAndSelect('esb_transactions.esb_record', 'esb_records')
    .where('esb_transactions.date IN (:dates) AND esb_records.id IN (:rowIds)', {
      dates,
      rowIds: esbRecordIds
    })
    .getMany();

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  try {
    const esbTransactions: ESBTransaction[] = [];
    dates.forEach((date) => {
      esbRecords.forEach((rec) => {
        const esbTx = data.find((dt) => dt.accountNo === rec.account_number && dt.date === date);

        if (esbTx) {
          const tx = new ESBTransaction();
          let amount = parseToNumber(rec.type === 'income' ? esbTx.creditAmount : esbTx.debitAmount);
          if (rec.percentage) {
            // Calculate amount by percentage from income
            amount = (parseToNumber(esbTx.creditAmount) * Number(rec.percentage)) / 100;
          }
          tx.amount = amount;
          tx.date = useDayjs(date).toDate();
          tx.type = rec.type;
          tx.branch = rec.branch;
          tx.esb_record = rec;
          esbTransactions.push(tx);
        }
      });
    });

    await queryRunner.manager.insert(ESBTransaction, esbTransactions);

    if (existingTx.length > 0) {
      await queryRunner.manager
        .createQueryBuilder()
        .from(ESBTransaction, 'esb_transactions')
        .delete()
        .where('esb_transactions.id IN (:deleteIds) ', {
          deleteIds: existingTx.map((v) => v.id)
        })
        .execute();
    }

    await useRedisClient.setData(timeoutKey, true, 60 * 5);

    await queryRunner.commitTransaction();
    return true;
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

export default {
  getList,
  syncGeneralLedger
};
