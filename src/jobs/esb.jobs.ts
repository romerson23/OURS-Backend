import { esbCredentials, GET_GENERAL_LEDGER_URL } from '@src/constants';
import dataSource from '@src/db/data-source';
import { Branch } from '@src/db/entities/branch.entity';
import { ESBTransaction } from '@src/db/entities/esb_transaction.entity';
import esbRecordRepository from '@src/repositories/esb-record.repository';
import esbTransactionRepository from '@src/repositories/esb-transaction.repository';
import { processBatchedRequests } from '@src/utils/batch-request';
import { useDayjs } from '@src/utils/dayjs';
import { parseToNumber, toArray } from '@src/utils/helpers';
import logger from '@src/utils/logger';
import { doRequest } from '@src/utils/request';

async function syncWithESB() {
  try {
    const branchQuery = dataSource
      .createQueryBuilder()
      .subQuery()
      .from(Branch, 'branches')
      .select('branches.id')
      .getQuery();

    const esbRecords = await esbRecordRepository
      .createQueryBuilder('esb_records')
      .leftJoinAndSelect('esb_records.branch', 'branches')
      .where('esb_records.branch_id IN ' + branchQuery)
      .getMany();

    if (esbRecords.length <= 0) return;

    const esbRecordIds = esbRecords.map((rec) => rec.id);

    const accountNumbers = new Set(esbRecords.map((rec) => rec.account_number));

    const mappedQuery = esbRecords.map((rec) => ({
      accountCode: rec.branch.esb_account_code,
      accountNo: rec.account_number,
      costCenter: 'Yes',
      branchCode: rec.branch.esb_branch_code,
      limit: 9999
    }));

    const currDate = useDayjs.utc().local().format('YYYY-MM-DD') as unknown as Date;
    const prevDate = useDayjs.utc().local().subtract(1, 'day').format('YYYY-MM-DD') as unknown as Date;
    const dates = [currDate, prevDate];
    const requestFunctions = dates.reduce<(() => Promise<any>)[]>((prev, curr) => {
      for (const q of mappedQuery) {
        const esbCred = esbCredentials.find((v) => v.code === q.accountCode);
        if (esbCred) {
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
      }
      return prev;
    }, []);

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
      logger.error('Request timed out while sync data from esb');
      return;
    }

    const data = successfulResults
      .map((item) => {
        const path = new URLSearchParams(item.path);
        const branchCode = path.get('branchCode');
        return toArray(toArray(item.result.data)[0]?.journalDetail)
          .map((row) => ({
            accountNo: row?.accountNo,
            accountDescription: row?.accountDescription,
            debitAmount: row?.debitAmount,
            creditAmount: row?.creditAmount,
            balance: row?.balance,
            date: row.journalDate,
            transactionType: row.transactionType,
            branchCode
          }))
          .filter((v) => accountNumbers.has(v.accountNo) && v.transactionType !== 'Opening Balance');
      })
      .flat(2);

    const existingTx = await esbTransactionRepository
      .createQueryBuilder('esb_transactions')
      .leftJoinAndSelect('esb_transactions.esb_record', 'esb_records')
      .where('esb_transactions.date IN (:dates) AND esb_records.id IN (:rowIds)', {
        dates,
        rowIds: esbRecordIds
      })
      .getMany();

    const existingESBRecordIds = new Set(existingTx.map((v) => v.esb_record.id));

    const esbTransactions: ESBTransaction[] = [];
    dates.forEach((date) => {
      esbRecords.forEach((rec) => {
        const esbTx = data.find(
          (dt) =>
            dt.accountNo === rec.account_number &&
            dt.branchCode === rec.branch.esb_branch_code &&
            dt.date === date
        );

        if (esbTx && !existingESBRecordIds.has(rec.id)) {
          const tx = new ESBTransaction();
          let amount = parseToNumber(rec.type === 'income' ? esbTx.creditAmount : esbTx.debitAmount);
          if (rec.percentage) {
            // Calculate amount by percentage from income
            amount = (parseToNumber(esbTx.creditAmount) * Number(rec.percentage)) / 100;
          }
          tx.amount = amount;
          tx.date = date;
          tx.type = rec.type;
          tx.branch = rec.branch;
          tx.esb_record = rec;
          esbTransactions.push(tx);
        }
      });
    });

    if (esbTransactions.length <= 0) {
      logger.info(`No ESB transaction can be sync on ${prevDate} or ${currDate}`);
      return;
    }

    await esbTransactionRepository.insert(esbTransactions);

    logger.info(`Daily sync ESB transactions success on ${prevDate} or ${currDate}`);
  } catch (error: any) {
    logger.fatal(error);
  }
}

export { syncWithESB };
