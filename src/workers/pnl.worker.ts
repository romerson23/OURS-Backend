import dataSource from '@src/db/data-source';
import { ReportReceiver } from '@src/db/entities/report_receiver.entity';
import { htmlToPdfFile, parseFileToString } from '@src/utils/file';
import logger from '@src/utils/logger';
import { redisOptions, useRedisClient } from '@src/utils/redis';
import { Worker } from 'bullmq';
import mustache from 'mustache';
import env from '@config/index';
import { useMailer } from '@src/utils/mailer';
import { useDayjs } from '@src/utils/dayjs';
import { FinancialCategory } from '@src/db/entities/financial_category.entity';
import { FinancialTransaction } from '@src/db/entities/financial_transaction.entity';
import { FinancialCategoryTypes } from '@src/types/financial-category';
import { IDRFormatter, omit, toArray } from '@src/utils/helpers';
import Redis from 'ioredis';
import esbService from '@src/services/esb.service';
import { esbCredentials } from '@src/constants';
import branchRepository from '@src/repositories/branch.repository';
import esbTransactionRepository from '@src/repositories/esb-transaction.repository';
import businessIntelligenceService from '@src/services/business-intelligence.service';
import { Weather } from '@src/db/entities/weather.entity';
import fs from 'fs';

const reportReceiverRepository = dataSource.getRepository(ReportReceiver);
const financialCategoryRepository = dataSource.getRepository(FinancialCategory);
const financialTransactionRepository = dataSource.getRepository(FinancialTransaction);
const weatherRepository = dataSource.getRepository(Weather);

export const redisClient = new Redis(omit(redisOptions, ['enableOfflineQueue']));

// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function getPNL(date: string, receiver: ReportReceiver) {
  const branch = await branchRepository.findOne({
    where: {
      id: receiver.branch.id
    }
  });

  if (!branch) return;

  const categories = await financialCategoryRepository
    .createQueryBuilder('financial_categories')
    .leftJoinAndSelect('financial_categories.financial_records', 'financial_records')
    .leftJoinAndSelect('financial_records.parent', 'parent')
    .where('financial_records.branch_id = :branch_id', {
      branch_id: branch.id
    })
    .getMany();

  const transactions = await financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .select([
      'financial_transactions.id',
      'financial_transactions.amount',
      'financial_transactions.type',
      'financial_transactions.date',
      'financial_records.id',
      'financial_records.name'
    ])
    .leftJoin('financial_transactions.financial_record', 'financial_records')
    .where('financial_transactions.date = :date AND financial_transactions.branch_id = :branch_id', {
      date,
      branch_id: branch.id
    })
    .orderBy('financial_transactions.date', 'ASC')
    .getMany();

  const mappedTransactions = transactions.map((transac) => ({
    id: transac.id,
    item: {
      id: transac.financial_record.id,
      name: transac.financial_record.name
    },
    amount: Number(transac.amount),
    date: transac.date
  }));

  const data = FinancialCategoryTypes.reduce((prev: Record<string, any>, curr) => {
    prev[curr] = categories
      .filter((category) => category.type === curr)
      .map((category) => {
        const items = category.financial_records
          .filter((v) => !v.is_child)
          .map((record) => {
            const children = category.financial_records
              .filter((v) => v.parent?.id === record.id)
              .map((rc) => {
                const total_transaction_amount = mappedTransactions
                  .filter((tx) => tx.item.id === rc.id)
                  .reduce((acc, curr) => (acc += Number(curr.amount)), 0);
                return {
                  id: rc.id,
                  name: rc.name,
                  formatted_total_transaction_amount: IDRFormatter(total_transaction_amount),
                  total_transaction_amount
                };
              });

            const total_transaction_amount =
              children.length === 0
                ? mappedTransactions
                    .filter((tx) => tx.item.id === record.id)
                    .reduce((acc, curr) => (acc += Number(curr.amount)), 0)
                : children
                    .map((ch) =>
                      mappedTransactions
                        .filter((tx) => tx.item.id === ch.id)
                        .reduce((acc, curr) => (acc += Number(curr.amount)), 0)
                    )
                    .reduce((acc, curr) => (acc += Number(curr)), 0);

            return {
              id: record.id,
              name: record.name,
              is_child: record.is_child,
              children,
              fullAccess: receiver.authority_type === 'full',
              formatted_total_transaction_amount: IDRFormatter(total_transaction_amount),
              total_transaction_amount
            };
          });

        const total_transaction_amount_per_category = items.reduce(
          (prev, curr) => (prev += curr.total_transaction_amount),
          0
        );

        return {
          category: {
            id: category.id,
            name: category.name,
            type: category.type
          },
          items,
          formatted_total_transaction_amount_per_category: IDRFormatter(
            total_transaction_amount_per_category
          ),
          total_transaction_amount_per_category
        };
      });
    return prev;
  }, {});

  const esbCred = esbCredentials.find((v) => v.code === branch.esb_account_code);

  if (!esbCred) {
    return;
  }

  const redisKey = `esb-general-ledger-report-${date}-branch-${branch.esb_branch_code}`;

  let esbGeneralLedger: Awaited<ReturnType<typeof esbService.fetchGeneralLedger>>;

  const cachedData = await useRedisClient.getData(redisKey);
  if (cachedData) {
    esbGeneralLedger = JSON.parse(cachedData);
  } else {
    esbGeneralLedger = await esbService.fetchGeneralLedger({
      dates: [date],
      branchCode: branch.esb_branch_code,
      esbCred
    });
    // store result to redis for 30 seconds
    await useRedisClient.setData(redisKey, JSON.stringify(esbGeneralLedger), 30);
  }

  const esbIncome = esbGeneralLedger.income.map((income) => ({
    ...income,
    items: income.items.map((item) => ({
      ...item,
      fullAccess: receiver.authority_type === 'full'
    }))
  }));

  const esbExpense = esbGeneralLedger.expense.map((expense) => ({
    ...expense,
    items: expense.items.map((item) => ({
      ...item,
      fullAccess: receiver.authority_type === 'full'
    }))
  }));

  const totalIncome = toArray([...data.income, ...esbGeneralLedger.income]).reduce(
    (prev, curr) => (prev += curr.total_transaction_amount_per_category),
    0
  );

  const totalExpense = toArray([...data.expense, ...esbGeneralLedger.expense]).reduce(
    (prev, curr) => (prev += curr.total_transaction_amount_per_category),
    0
  );

  const profit = totalIncome - totalExpense;

  return {
    date,
    ...data,
    esbIncome,
    esbExpense,
    totalIncome,
    totalExpense,
    profit,
    isMinus: profit < 0,
    formattedTotalIncome: IDRFormatter(totalIncome),
    formattedTotalExpense: IDRFormatter(totalExpense),
    formattedProfit: IDRFormatter(profit)
  };
}

async function getPNLV2(date: string, receiver: ReportReceiver) {
  const branch = await branchRepository.findOne({
    where: {
      id: receiver.branch.id
    }
  });

  if (!branch) return;

  const redisKey = `esb-general-ledger-report-v2-branch-${branch.id}`;
  const cachedData = await useRedisClient.getData(redisKey);

  if (cachedData) {
    return JSON.parse(cachedData);
  }

  const transactions = await financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .select([
      'financial_transactions.id',
      'financial_transactions.amount',
      'financial_transactions.type',
      'financial_transactions.date',
      'financial_records.id',
      'financial_records.name'
    ])
    .leftJoin('financial_transactions.financial_record', 'financial_records')
    .where('financial_transactions.date = :date AND financial_transactions.branch_id = :branch_id', {
      date,
      branch_id: branch.id
    })
    .orderBy('financial_transactions.date', 'ASC')
    .getMany();

  const mappedTransactions = transactions.map((transac) => ({
    id: transac.id,
    item: {
      id: transac.financial_record.id,
      name: transac.financial_record.name
    },
    amount: Number(transac.amount),
    date: transac.date
  }));

  const categories = await financialCategoryRepository
    .createQueryBuilder('financial_categories')
    .leftJoinAndSelect('financial_categories.financial_records', 'financial_records')
    .leftJoinAndSelect('financial_records.parent', 'parent')
    .where('financial_records.branch_id = :branch_id', {
      branch_id: branch.id
    })
    .getMany();

  const data = FinancialCategoryTypes.reduce((prev: Record<string, any>, curr) => {
    prev[curr] = categories
      .filter((category) => category.type === curr)
      .map((category) => {
        const items = category.financial_records
          .filter((v) => !v.is_child)
          .map((record) => {
            const children = category.financial_records
              .filter((v) => v.parent?.id === record.id)
              .map((rc) => {
                const total_transaction_amount = mappedTransactions
                  .filter((tx) => tx.item.id === rc.id)
                  .reduce((acc, curr) => (acc += Number(curr.amount)), 0);
                return {
                  id: rc.id,
                  name: rc.name,
                  formatted_total_transaction_amount: IDRFormatter(total_transaction_amount),
                  total_transaction_amount
                };
              });

            const total_transaction_amount =
              children.length === 0
                ? mappedTransactions
                    .filter((tx) => tx.item.id === record.id)
                    .reduce((acc, curr) => (acc += Number(curr.amount)), 0)
                : children
                    .map((ch) =>
                      mappedTransactions
                        .filter((tx) => tx.item.id === ch.id)
                        .reduce((acc, curr) => (acc += Number(curr.amount)), 0)
                    )
                    .reduce((acc, curr) => (acc += Number(curr)), 0);

            return {
              id: record.id,
              name: record.name,
              is_child: record.is_child,
              children,
              fullAccess: receiver.authority_type === 'full',
              formatted_total_transaction_amount: IDRFormatter(total_transaction_amount),
              total_transaction_amount
            };
          });

        const total_transaction_amount_per_category = items.reduce(
          (prev, curr) => (prev += curr.total_transaction_amount),
          0
        );

        return {
          category: {
            id: category.id,
            name: category.name,
            type: category.type
          },
          items,
          formatted_total_transaction_amount_per_category: IDRFormatter(
            total_transaction_amount_per_category
          ),
          total_transaction_amount_per_category
        };
      });
    return prev;
  }, {});

  // Populate ESB Transaction
  const esbTransactions = await esbTransactionRepository
    .createQueryBuilder('esb_transactions')
    .select([
      'esb_transactions.id',
      'esb_transactions.amount',
      'esb_transactions.type',
      'esb_transactions.date',
      'esb_records.id',
      'esb_records.name'
    ])
    .leftJoin('esb_transactions.esb_record', 'esb_records')
    .where('esb_transactions.date = :date AND esb_transactions.branch_id = :branch_id', {
      date,
      branch_id: branch.id
    })
    .orderBy('esb_transactions.date', 'ASC')
    .getMany();

  const mappedESBTransactions = esbTransactions.map((transac) => ({
    id: transac.id,
    item: {
      id: transac.esb_record.id,
      name: transac.esb_record.name
    },
    amount: Number(transac.amount),
    date: transac.date
  }));

  const esbCategories = await financialCategoryRepository
    .createQueryBuilder('financial_categories')
    .leftJoinAndSelect('financial_categories.esb_records', 'esb_records')
    .where('esb_records.branch_id = :branch_id ', {
      branch_id: branch.id
    })
    .getMany();

  const categoryESBTransactions = FinancialCategoryTypes.reduce((prev: Record<string, any>, curr) => {
    prev[curr] = esbCategories
      .filter((category) => category.type === curr)
      .map((category) => {
        const items = category.esb_records.map((record) => {
          const total_transaction_amount = mappedESBTransactions
            .filter((tx) => tx.item.id === record.id)
            .reduce((acc, curr) => (acc += Number(curr.amount)), 0);

          return {
            id: record.id,
            name: record.name,
            fullAccess: receiver.authority_type === 'full',
            formatted_total_transaction_amount: IDRFormatter(total_transaction_amount),
            total_transaction_amount
          };
        });

        const total_transaction_amount_per_category = items.reduce(
          (prev, curr) => (prev += curr.total_transaction_amount),
          0
        );

        return {
          category: {
            id: category.id,
            name: category.name,
            type: category.type
          },
          items,
          formatted_total_transaction_amount_per_category: IDRFormatter(
            total_transaction_amount_per_category
          ),
          total_transaction_amount_per_category
        };
      });
    return prev;
  }, {});

  const esbIncome = toArray(categoryESBTransactions.income).map((income) => ({
    ...income,
    items: toArray(income.items).map((item) => ({
      ...item,
      fullAccess: receiver.authority_type === 'full'
    }))
  }));

  const esbExpense = toArray(categoryESBTransactions.expense).map((expense) => ({
    ...expense,
    items: toArray(expense.items).map((item) => ({
      ...item,
      fullAccess: receiver.authority_type === 'full'
    }))
  }));

  const totalIncome = toArray([...data.income, ...categoryESBTransactions.income]).reduce(
    (prev, curr) => (prev += curr.total_transaction_amount_per_category),
    0
  );

  const totalExpense = toArray([...data.expense, ...categoryESBTransactions.expense]).reduce(
    (prev, curr) => (prev += curr.total_transaction_amount_per_category),
    0
  );

  const profit = totalIncome - totalExpense;

  const result = {
    date,
    ...data,
    esbIncome,
    esbExpense,
    totalIncome,
    totalExpense,
    profit,
    isMinus: profit < 0,
    formattedTotalIncome: IDRFormatter(totalIncome),
    formattedTotalExpense: IDRFormatter(totalExpense),
    formattedProfit: IDRFormatter(profit)
  };

  // store result to redis for 30 seconds
  await useRedisClient.setData(redisKey, JSON.stringify(result), 30);

  return result;
}

const worker = new Worker('profit-&-loss', async () => {}, {
  connection: redisClient,
  autorun: false
});

worker.on('active', async (job) => {
  try {
    logger.info({ message: `Job ${job.id} is active running` });

    const receiver = await reportReceiverRepository.findOne({
      where: { id: job.data?.id },
      relations: { branch: true }
    });

    if (!receiver) return;

    const previousDate = useDayjs.utc().local().subtract(1, 'day').format('YYYY-MM-DD');
    const template = await parseFileToString('./src/views/template-pnl.html', 'utf8');
    const prevWeather = await weatherRepository.findOne({
      where: {
        branch: {
          id: receiver.branch.id
        },
        date: useDayjs(previousDate).toDate()
      }
    });

    const filename = `report-profit-&-loss-${receiver.branch.name}-${previousDate}.pdf`;
    const dirPath = 'uploads/reports/';
    const fileFullPath = dirPath.concat(filename);

    try {
      await fs.promises.access(fileFullPath);
    } catch {
      await fs.promises.mkdir(dirPath, { recursive: true });

      const data = await getPNLV2(previousDate, receiver);

      const htmlResult = mustache.render(template, {
        ...data,
        avgtemp_c: prevWeather?.avgtemp_c ?? '-',
        description: prevWeather?.description ?? '-'
      });
      await htmlToPdfFile(htmlResult, fileFullPath);
    }

    const question = `Please give me one sentence, that is comparing result of profit from ${useDayjs(previousDate).format('DD MMM YYYY')} with last week with same day on branch ${receiver.branch.name}`;

    let aiStatement = '';
    try {
      aiStatement = (await businessIntelligenceService.askQuestion(question)) as string;
    } catch (error) {
      // noop
    }

    await useMailer({
      from: env.MAILER_USER,
      to: receiver.email,
      subject: `Daily Report PNL ${receiver.branch.name} - ${useDayjs(previousDate).format('DD MMM YYYY')}`,
      template: 'report-pnl',
      context: {
        email: receiver.email.split('@')[0],
        date: useDayjs(previousDate).format('DD MMM YYYY'),
        branch: receiver.branch.name,
        link: env.WEBSITE_URL.concat('/profit-n-loss'),
        aiStatement: aiStatement || '-'
      },
      attachments: [
        {
          filename,
          path: fileFullPath
        }
      ]
    });
  } catch (error) {
    logger.fatal(error);
  }
});

worker.on('completed', (job) => {
  logger.info({ message: `Job ${job.id} is completed` });
});

worker.on('error', (err) => {
  logger.error(err);
});

export default worker;
