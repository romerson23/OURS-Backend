import dataSource from '@src/db/data-source';
import { FinancialRecord } from '@src/db/entities/financial_record.entity';
import { FinancialTransaction } from '@src/db/entities/financial_transaction.entity';
import type { CustomRange } from '@src/types/financial-record';
import { generateHumanText } from '@src/utils/date';
import { useDayjs } from '@src/utils/dayjs';
import { omit } from '@src/utils/helpers';
import logger from '@src/utils/logger';
import { redisOptions } from '@src/utils/redis';
import { Worker } from 'bullmq';
import Redis from 'ioredis';
import { RRule, rrulestr } from 'rrule';

const financialRecordRepository = dataSource.getRepository(FinancialRecord);
const financialTransactionRepository = dataSource.getRepository(FinancialTransaction);

export const redisClient = new Redis(omit(redisOptions, ['enableOfflineQueue']));

const worker = new Worker('financial-transaction', async () => {}, {
  connection: redisClient,
  settings: {
    repeatStrategy: (millis, opts) => {
      const currentDate =
        opts.startDate && new Date(opts.startDate) > new Date(millis)
          ? new Date(opts.startDate)
          : new Date(millis);
      const rrule = rrulestr(opts.pattern as string);
      if (rrule.origOptions.count && !rrule.origOptions.dtstart) {
        throw new Error('DTSTART must be defined to use COUNT with rrule');
      }

      const next_occurrence = rrule.after(currentDate, false);
      return next_occurrence?.getTime();
    }
  },
  autorun: false
});

worker.on('active', async (job) => {
  try {
    logger.info({ message: `Job ${job.id} is active running` });

    const record = await financialRecordRepository.findOne({
      where: { id: job.data?.id ?? 0 },
      relations: { branch: true }
    });

    if (!record) return;

    const currentDate = useDayjs.utc().local().format('YYYY-MM-DD') as unknown as Date;

    const existingExpenses = await financialTransactionRepository
      .createQueryBuilder('financial_transactions')
      .leftJoinAndSelect('financial_transactions.financial_record', 'financial_records')
      .where('financial_transactions.date = :date AND financial_records.id = :rowId', {
        date: currentDate,
        rowId: record.id
      })
      .getOne();

    if (existingExpenses) return;

    let amount = record.initial_amount;

    // Split initial amount by dates size
    if (record.custom_range && record.is_split) {
      const humanText = generateHumanText(record.custom_range as CustomRange);
      const rrule = RRule.fromText(humanText);
      const dt = useDayjs().toDate();

      const newRRule = new RRule({
        ...rrule.options,
        dtstart: new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate())),
        byhour: 0, // 00.00 AM in UTC+0 or 07.00 AM in Asia/Jakarta
        byminute: 0,
        bysecond: 0,
        tzid: 'Asia/Jakarta'
      });

      const listDates = newRRule.all();
      amount = record.initial_amount / listDates.length;
    }

    const expense = new FinancialTransaction();
    expense.amount = amount;
    expense.type = 'expense';
    expense.date = currentDate;
    expense.financial_record = record;
    expense.branch = record.branch;

    await financialTransactionRepository.save(expense);
  } catch (error) {
    logger.error(error);
  }
});

worker.on('completed', (job) => {
  logger.info({ message: `Job ${job.id} is completed` });
});

worker.on('error', (err) => {
  logger.error(err);
});

export default worker;
