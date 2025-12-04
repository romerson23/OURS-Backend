import ResponseError from '@src/error';
import { type CategoryType, FinancialCategoryTypes } from '@src/types/financial-category';
import type { DateOptions } from '@src/utils/date';
import { filterOptions, getDates } from '@src/utils/date';
import type { Request } from 'express';
import esbService from '@src/services/esb.service';
import { esbCredentials } from '@src/constants';
import { useRedisClient } from '@src/utils/redis';
import branchRepository from '@src/repositories/branch.repository';
import financialCategoryRepository from '@src/repositories/financial-category.repository';
import financialTransactionRepository from '@src/repositories/financial-transaction.repository';
import esbTransactionRepository from '@src/repositories/esb-transaction.repository';
import { type Branch } from '@src/db/entities/branch.entity';
import { IDRFormatter, toArray } from '@src/utils/helpers';
import excelJs from 'exceljs';
import weatherRepository from '@src/repositories/weather.repository';
import { useDayjs } from '@src/utils/dayjs';
import fs from 'fs';
import { type Weather } from '@src/db/entities/weather.entity';
import { type FinancialCategory } from '@src/db/entities/financial_category.entity';
import mustache from 'mustache';
import { htmlToPdfFile, parseFileToString } from '@src/utils/file';

type CategoryItem = {
  id: number;
  name: string;
  fullAccess: boolean;
  formatted_total_transaction_amount: string;
  total_transaction_amount: number;
};

type DetailCategory = {
  category: FinancialCategory;
  items: CategoryItem[];
  formatted_total_transaction_amount_per_category: string;
  total_transaction_amount_per_category: number;
};

type CategoryTransaction = Record<CategoryType, DetailCategory[]>;

async function getPNL(req: Request) {
  const { range, start_date, end_date } = req.query;
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : 'last_week') as DateOptions;
  const dates = getDates(opt, {
    startDate: start_date as string,
    endDate: end_date as string
  });

  if (dates.length > 31) {
    throw new ResponseError(400, 'Please select date range with a maximum of 31 days ');
  }

  const branch = await branchRepository.getById(Number(req.query?.branch_id));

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
    .where('financial_transactions.date IN (:dates) AND financial_transactions.branch_id = :branch_id', {
      dates,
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

  const categoryTransctions = FinancialCategoryTypes.reduce((prev: Record<string, any>, curr) => {
    prev[curr] = categories
      .filter((category) => category.type === curr)
      .map((category) => ({
        category: {
          id: category.id,
          name: category.name,
          type: category.type
        },
        items: category.financial_records
          .filter((v) => !v.is_child)
          .map((record) => {
            const children = category.financial_records
              .filter((v) => v.parent?.id === record.id)
              .map((rc) => ({
                id: rc.id,
                name: rc.name,
                transactions: mappedTransactions
                  .filter((tx) => tx.item.id === rc.id)
                  .map((transaction) => ({
                    id: transaction.id,
                    amount: Number(transaction.amount),
                    date: transaction.date
                  })),
                total_transaction_amount: mappedTransactions
                  .filter((tx) => tx.item.id === rc.id)
                  .reduce((acc, curr) => (acc += Number(curr.amount)), 0)
              }));

            return {
              id: record.id,
              name: record.name,
              is_child: record.is_child,
              children,
              transactions:
                children.length === 0
                  ? mappedTransactions
                      .filter((tx) => tx.item.id === record.id)
                      .map((transaction) => ({
                        id: transaction.id,
                        amount: Number(transaction.amount),
                        date: transaction.date
                      }))
                  : children.reduce((acc: Record<string, any>[], ch) => {
                      const filteredTransactions = mappedTransactions
                        .filter((ct) => ct.item.id === ch.id)
                        .map((transaction) => ({
                          id: transaction.id,
                          amount: Number(transaction.amount),
                          date: transaction.date
                        }));
                      return acc.concat(filteredTransactions);
                    }, []),
              total_transaction_amount:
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
                      .reduce((acc, curr) => (acc += Number(curr)), 0)
            };
          })
      }));
    return prev;
  }, {});

  const esbCred = esbCredentials.find((v) => v.code === branch.esb_account_code);

  if (!esbCred) {
    throw new ResponseError(400, 'Invalid ESB Credential');
  }

  const redisKey = `esb-general-ledger-pnl-${opt !== 'custom' ? range : start_date + '-to-' + end_date}-branch-${branch.esb_branch_code}`;

  const cachedData = await useRedisClient.getData(redisKey);

  let esbTransactions: Awaited<ReturnType<typeof esbService.fetchGeneralLedger>>;

  if (cachedData) {
    esbTransactions = JSON.parse(cachedData);
  } else {
    esbTransactions = await esbService.fetchGeneralLedger({
      dates,
      branchCode: branch.esb_branch_code,
      esbCred
    });
    // store result to redis for 30 seconds
    await useRedisClient.setData(redisKey, JSON.stringify(esbTransactions), 30);
  }

  const data = {
    ...categoryTransctions,
    esb_income: esbTransactions?.income,
    esb_expense: esbTransactions?.expense
  };

  return { dates, ...data };
}

async function getPNLV2(req: Request) {
  const { range, start_date, end_date } = req.query;
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : 'last_week') as DateOptions;
  const dates = getDates(opt, {
    startDate: start_date as string,
    endDate: end_date as string
  });

  if (dates.length > 31) {
    throw new ResponseError(400, 'Please select date range with a maximum of 31 days ');
  }

  const branch = await branchRepository.getById(Number(req.query?.branch_id));

  const categories = await financialCategoryRepository
    .createQueryBuilder('financial_categories')
    .leftJoinAndSelect('financial_categories.financial_percentages', 'financial_percentages')
    .where('financial_percentages.branch_id = :branch_id', {
      branch_id: branch.id
    })
    .getMany();

  const esbCred = esbCredentials.find((v) => v.code === branch.esb_account_code);

  if (!esbCred) {
    throw new ResponseError(400, 'Invalid ESB Credential');
  }

  // Fetch only total sales
  const totalSalesRedisKey = `esb-total-sales-pnl-${opt !== 'custom' ? range : start_date + '-to-' + end_date}-branch-${branch.esb_branch_code}`;
  let totalSales: Awaited<ReturnType<typeof esbService.getTotalSales>>;
  const cachedTotalSales = await useRedisClient.getData(totalSalesRedisKey);

  if (cachedTotalSales) {
    totalSales = JSON.parse(cachedTotalSales);
  } else {
    totalSales = await esbService.getTotalSales({
      dates,
      branchCode: branch.esb_branch_code,
      esbCred
    });
    await useRedisClient.setData(totalSalesRedisKey, JSON.stringify(totalSales), 30);
  }

  type Transaction = {
    id: number | null;
    amount: number;
    date: string;
    percentage: number;
  };

  const expense = categories.map((category) => {
    const items = category.financial_percentages.map((pcg) => {
      const transactions = dates.reduce((prev: Transaction[], curr) => {
        const amount = totalSales.filter((sale) => sale.date === curr).reduce((a, b) => (a += b.total), 0);

        if (amount !== 0) {
          prev.push({
            id: null,
            amount: (amount * Number(pcg.percentage)) / 100,
            percentage: Number(pcg.percentage),
            date: curr
          });
        }
        return prev;
      }, []);
      return {
        id: pcg.id,
        name: pcg.name,

        is_child: false,
        children: [],
        transactions,
        total_transaction_amount: transactions.reduce((prev, curr) => (prev += curr.amount), 0)
      };
    });

    return {
      category: {
        id: category.id,
        name: category.name,
        type: category.type
      },
      items,
      total_transaction_amount: items.reduce((prev, curr) => (prev += curr.total_transaction_amount), 0)
    };
  });

  // Fetch all general ledger
  const redisKey = `esb-general-ledger-pnl-${opt !== 'custom' ? range : start_date + '-to-' + end_date}-branch-${branch.esb_branch_code}`;

  const cachedData = await useRedisClient.getData(redisKey);

  let esbTransactions: Awaited<ReturnType<typeof esbService.fetchGeneralLedger>>;

  if (cachedData) {
    esbTransactions = JSON.parse(cachedData);
  } else {
    esbTransactions = await esbService.fetchGeneralLedger({
      dates,
      branchCode: branch.esb_branch_code,
      esbCred
    });
    // store result to redis for 30 seconds
    await useRedisClient.setData(redisKey, JSON.stringify(esbTransactions), 30);
  }

  const parsePercentage = (val: number) =>
    val
      .toLocaleString('id-ID', { maximumFractionDigits: 1 })
      .replace(/\./g, '_') // Temporarily replace dots
      .replace(/,/g, '.') // Replace commas with dots
      .replace(/_/g, ','); // Replace temporary underscores with commas

  const esbData = {
    ...esbTransactions,
    income: esbTransactions.income.map((inc) => {
      return {
        ...inc,
        items: inc.items.map((item) => {
          return {
            ...item,
            transactions: item.transactions.map((tx) => {
              const currentTx = totalSales.find((sale) => sale.date === tx.date);
              if (!currentTx) return;

              const percentage = Number(parsePercentage((tx.amount / currentTx.total) * 100));

              return {
                ...tx,
                percentage
              };
            })
          };
        })
      };
    })
  };

  return {
    dates,
    esb_sales: totalSales,
    expense,
    esb_income: esbData.income,
    esb_expense: esbData?.expense
  };
}

async function getPNLV3(req: Request) {
  const { range, start_date, end_date } = req.query;
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : 'last_week') as DateOptions;
  const dates = getDates(opt, {
    startDate: start_date as string,
    endDate: end_date as string
  });

  if (dates.length > 31) {
    throw new ResponseError(400, 'Please select date range with a maximum of 31 days ');
  }

  const branch = await branchRepository.getById(Number(req.query?.branch_id));

  const redisKey = `esb-pnl-v3-${range !== 'custom' ? range : start_date + '-to-' + end_date}-branch-${branch.id}`;

  const cachedData = await useRedisClient.getData(redisKey);

  if (cachedData) {
    return JSON.parse(cachedData);
  }

  // Populate Financial Transaction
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
    .where('financial_transactions.date IN (:dates) AND financial_transactions.branch_id = :branch_id', {
      dates,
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
    .leftJoinAndSelect('financial_categories.esb_records', 'esb_records')
    .leftJoinAndSelect('financial_records.parent', 'parent')
    .where('financial_records.branch_id = :branch_id', {
      branch_id: branch.id
    })
    .getMany();

  const categoryTransactions = FinancialCategoryTypes.reduce((prev: Record<string, any>, curr) => {
    prev[curr] = categories
      .filter((category) => category.type === curr)
      .map((category) => ({
        category: {
          id: category.id,
          name: category.name,
          type: category.type
        },
        items: category.financial_records
          .filter((v) => !v.is_child)
          .map((record) => {
            const children = category.financial_records
              .filter((v) => v.parent?.id === record.id)
              .map((rc) => ({
                id: rc.id,
                name: rc.name,
                transactions: mappedTransactions
                  .filter((tx) => tx.item.id === rc.id)
                  .map((transaction) => ({
                    id: transaction.id,
                    amount: Number(transaction.amount),
                    date: transaction.date
                  })),
                total_transaction_amount: mappedTransactions
                  .filter((tx) => tx.item.id === rc.id)
                  .reduce((acc, curr) => (acc += Number(curr.amount)), 0)
              }));

            return {
              id: record.id,
              name: record.name,
              is_child: record.is_child,
              children,
              transactions:
                children.length === 0
                  ? mappedTransactions
                      .filter((tx) => tx.item.id === record.id)
                      .map((transaction) => ({
                        id: transaction.id,
                        amount: Number(transaction.amount),
                        date: transaction.date
                      }))
                  : children.reduce((acc: Record<string, any>[], ch) => {
                      const filteredTransactions = mappedTransactions
                        .filter((ct) => ct.item.id === ch.id)
                        .map((transaction) => ({
                          id: transaction.id,
                          amount: Number(transaction.amount),
                          date: transaction.date
                        }));
                      return acc.concat(filteredTransactions);
                    }, []),
              total_transaction_amount:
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
                      .reduce((acc, curr) => (acc += Number(curr)), 0)
            };
          })
      }));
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
    .where('esb_transactions.date IN (:dates) AND esb_transactions.branch_id = :branch_id', {
      dates,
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
      .map((category) => ({
        category: {
          id: category.id,
          name: category.name,
          type: category.type
        },
        items: category.esb_records.map((record) => {
          return {
            id: record.id,
            name: record.name,
            is_child: null,
            children: [],
            transactions: mappedESBTransactions
              .filter((tx) => tx.item.id === record.id)
              .map((transaction) => ({
                id: transaction.id,
                amount: Number(transaction.amount),
                date: transaction.date
              })),
            total_transaction_amount: mappedESBTransactions
              .filter((tx) => tx.item.id === record.id)
              .reduce((acc, curr) => (acc += Number(curr.amount)), 0)
          };
        })
      }));
    return prev;
  }, {});

  const result = {
    dates,
    ...categoryTransactions,
    esb_income: categoryESBTransactions.income,
    esb_expense: categoryESBTransactions.expense
  };

  // store result to redis for 30 seconds
  await useRedisClient.setData(redisKey, JSON.stringify(result), 30);

  return result;
}

async function getPNLByDate(branch: Branch, date: string) {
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

  const data = FinancialCategoryTypes.reduce((prev: CategoryTransaction, curr) => {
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
              fullAccess: false,
              formatted_total_transaction_amount: IDRFormatter(total_transaction_amount),
              total_transaction_amount
            };
          });

        const total_transaction_amount_per_category = items.reduce(
          (prev, curr) => (prev += curr.total_transaction_amount),
          0
        );

        return {
          category,
          items,
          formatted_total_transaction_amount_per_category: IDRFormatter(
            total_transaction_amount_per_category
          ),
          total_transaction_amount_per_category
        };
      });
    return prev;
  }, {} as CategoryTransaction);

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

  const categoryESBTransactions = FinancialCategoryTypes.reduce((prev: CategoryTransaction, curr) => {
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
            fullAccess: false,
            formatted_total_transaction_amount: IDRFormatter(total_transaction_amount),
            total_transaction_amount
          };
        });

        const total_transaction_amount_per_category = items.reduce(
          (prev, curr) => (prev += curr.total_transaction_amount),
          0
        );

        return {
          category,
          items,
          formatted_total_transaction_amount_per_category: IDRFormatter(
            total_transaction_amount_per_category
          ),
          total_transaction_amount_per_category
        };
      });
    return prev;
  }, {} as CategoryTransaction);

  const esbIncome = toArray<DetailCategory>(categoryESBTransactions.income).map((income) => ({
    ...income,
    items: toArray<CategoryItem>(income.items).map((item) => ({
      ...item,
      fullAccess: false
    }))
  }));

  const esbExpense = toArray<DetailCategory>(categoryESBTransactions.expense).map((expense) => ({
    ...expense,
    items: toArray<CategoryItem>(expense.items).map((item) => ({
      ...item,
      fullAccess: false
    }))
  }));

  const totalIncome = toArray<DetailCategory>([...data.income, ...categoryESBTransactions.income]).reduce(
    (prev, curr) => (prev += curr.total_transaction_amount_per_category),
    0
  );

  const totalExpense = toArray<DetailCategory>([...data.expense, ...categoryESBTransactions.expense]).reduce(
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

async function generateFileReport(params: {
  data: any;
  branch: Branch;
  date: string;
  weather: Weather | null;
  path: string;
}) {
  const workbook = new excelJs.Workbook();
  const sheet = workbook.addWorksheet(`Financial Report - ${params.branch.name}`);

  sheet.columns = [
    { header: 'Description', key: 'desc', width: 40 },
    { header: 'Amount', key: 'amount', width: 20 }
  ];

  // Report Header
  sheet.mergeCells('A1:B1');
  const title = sheet.getCell('A1');
  title.value = `Financial Report - ${params.date}`;
  title.font = { bold: true, size: 14 };
  title.alignment = { horizontal: 'left' };

  // Weather Info
  sheet.addRow([]);
  sheet.addRow(['Weather Info']);
  sheet.getCell('A3').font = { bold: true };

  sheet.addRow(['Average Temperature:', `${params.weather?.avgtemp_c ?? '-'}°C`]);
  sheet.addRow(['Description:', params.weather?.description ?? '-']);
  sheet.addRow([]);

  // Helper to add category + total row
  const addSection = (title: string, totalLabel: string, amount: number) => {
    // Category Title
    sheet.addRow([title]);
    sheet.getCell(`A${sheet.lastRow?.number}`).font = { bold: true };

    // Total row
    sheet.addRow([totalLabel, amount]);
    const totalRow = sheet.lastRow;
    if (totalRow) {
      totalRow.getCell(1).font = { bold: true };
      totalRow.getCell(2).numFmt = '[$IDR ]#,##0;[Red][$IDR ]-#,##0';
    }
    sheet.addRow([]);
  };

  // ESB Income
  (params.data.esbIncome as DetailCategory[]).forEach((val) => {
    addSection(val.category.name, `Total ${val.category.name}`, val.total_transaction_amount_per_category);
  });

  // ESB Expense
  (params.data.esbExpense as DetailCategory[]).forEach((val) => {
    addSection(val.category.name, `Total ${val.category.name}`, val.total_transaction_amount_per_category);
  });

  // Income
  (params.data.income as DetailCategory[]).forEach((val) => {
    addSection(val.category.name, `Total ${val.category.name}`, val.total_transaction_amount_per_category);
  });

  // Expense
  (params.data.expense as DetailCategory[]).forEach((val) => {
    addSection(val.category.name, `Total ${val.category.name}`, val.total_transaction_amount_per_category);
  });

  // Footer Summary
  const footer = [
    ['Total Income', params.data.totalIncome],
    ['Total Expense', params.data.totalExpense],
    ['Operating Profit', params.data.profit]
  ];

  footer.forEach(([label, value]) => {
    const row = sheet.addRow([label, value]);
    row.font = { bold: true };
    row.getCell(2).numFmt = '[$IDR ]#,##0;[Red][$IDR ]-#,##0';

    if (label === 'Operating Profit') {
      row.getCell(2).font = { color: { argb: 'FF00AA00' }, bold: true }; // green bold
    }
  });

  await workbook.xlsx.writeFile(params.path);
}

async function exportPNL(req: Request) {
  const supportedFiles = ['xlsx', 'pdf'] as const;
  type SupportedFile = (typeof supportedFiles)[number];

  const { branch_id, date, ext } = req.query;

  if (!date) {
    throw new ResponseError(400, 'Invalid date');
  }

  const dateQueryValue = useDayjs(date as string).format('YYYY-MM-DD');
  const currDate = useDayjs.utc().local().format('YYYY-MM-DD');

  // Allow only previous date
  if (useDayjs(dateQueryValue).isSameOrAfter(currDate)) {
    throw new ResponseError(
      400,
      `Report is not yet available for ${useDayjs(dateQueryValue).format('MMMM DD, YYYY')}`
    );
  }

  const fileExtension = ext as SupportedFile;

  if (!supportedFiles.includes(fileExtension)) {
    throw new ResponseError(400, 'File type does not supported');
  }

  const branch = await branchRepository.getById(Number(branch_id));

  const filename = `report-profit-&-loss-${branch.name}-${date}.${fileExtension}`;
  const dirPath = 'uploads/reports/';
  const fileFullPath = dirPath.concat(filename);
  const weather = await weatherRepository.findOne({
    where: {
      branch: {
        id: branch.id
      },
      date: useDayjs(dateQueryValue).toDate()
    }
  });

  await fs.promises.mkdir(dirPath, { recursive: true });

  const data = await getPNLByDate(branch, dateQueryValue);

  if (fileExtension === 'xlsx') {
    await generateFileReport({ branch, date: dateQueryValue, path: fileFullPath, weather: weather, data });
  } else if (fileExtension === 'pdf') {
    const template = await parseFileToString('./src/views/template-pnl.html', 'utf8');
    const htmlResult = mustache.render(template, {
      ...data,
      avgtemp_c: weather?.avgtemp_c ?? '-',
      description: weather?.description ?? '-'
    });
    await htmlToPdfFile(htmlResult, fileFullPath);
  }

  return {
    filename,
    path: '/public/reports/'.concat(filename)
  };
}

export default {
  getPNL,
  getPNLV2,
  getPNLV3,
  exportPNL
};
