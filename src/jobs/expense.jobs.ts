import dataSource from '@src/db/data-source';
import { FinancialRecord } from '@src/db/entities/financial_record.entity';
import { FinancialTransaction } from '@src/db/entities/financial_transaction.entity';
import type { RepeatType } from '@src/types/financial-record';
import { useDayjs } from '@src/utils/dayjs';
import logger from '@src/utils/logger';

const financialRecordRepository = dataSource.getRepository(FinancialRecord);
const financialTransactionRepository = dataSource.getRepository(FinancialTransaction);

async function createScheduledExpense(repeatType: RepeatType) {
  try {
    const rows = await financialRecordRepository
      .createQueryBuilder('financial_records')
      .leftJoinAndSelect('financial_records.financial_category', 'financial_categories')
      .leftJoinAndSelect('financial_records.branch', 'branches')
      .where('financial_records.repeat_type = :repeatType', {
        repeatType
      })
      .getMany();

    const rowIds = rows.map((v) => v.id);

    if (rowIds.length <= 0) return;

    const currentDate = useDayjs.utc().local().format('YYYY-MM-DD') as unknown as Date;

    logger.info(`[${repeatType.toUpperCase()}] Creating expense on ${currentDate}`);

    const existingExpenses = await financialTransactionRepository
      .createQueryBuilder('financial_transactions')
      .leftJoinAndSelect('financial_transactions.financial_record', 'financial_records')
      .where('financial_transactions.date = :date AND financial_records.id IN (:rowIds)', {
        date: currentDate,
        rowIds
      })
      .getMany();

    const existingExpenseRecordIds = new Set(existingExpenses.map((v) => v.financial_record.id));

    const expenses: FinancialTransaction[] = [];
    rows.forEach((row) => {
      if (!existingExpenseRecordIds.has(row.id)) {
        const exp = new FinancialTransaction();
        exp.amount = row.initial_amount;
        exp.type = 'expense';
        exp.date = currentDate;
        exp.financial_record = row;
        exp.branch = row.branch;

        expenses.push(exp);
      }
    });

    if (expenses.length <= 0) {
      logger.info(`[${repeatType.toUpperCase()}] No expense data created on ${currentDate}`);
      return;
    }

    await financialTransactionRepository.insert(expenses);

    logger.info(`[${repeatType.toUpperCase()}] Create expense success on ${currentDate}`);
  } catch (error: any) {
    logger.fatal(error);
  }
}

export { createScheduledExpense };
