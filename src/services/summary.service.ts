import { esbCredentials } from '@src/constants';
import ResponseError from '@src/error';
import type { ESBAccount } from '@src/types/esb';
import type { DateOptions } from '@src/utils/date';
import { filterOptions, getDates } from '@src/utils/date';
import { useDayjs } from '@src/utils/dayjs';
import { toArray } from '@src/utils/helpers';
import { useRedisClient } from '@src/utils/redis';
import { doRequest } from '@src/utils/request';
import type { Request } from 'express';
import esbService from './esb.service';
import branchRepository from '@src/repositories/branch.repository';
import financialTransactionRepository from '@src/repositories/financial-transaction.repository';
import financialCategoryRepository from '@src/repositories/financial-category.repository';
import productRepository from '@src/repositories/product.repository';
import saleRepository from '@src/repositories/sale.repository';
import esbTransactionRepository from '@src/repositories/esb-transaction.repository';
import { FinancialCategoryTypes } from '@src/types/financial-category';

async function fetchSaleSummary(params: { saleFrom: string; saleTo: string; esbCred: ESBAccount }) {
  try {
    const encoded = Buffer.from(params.esbCred.username + ':' + params.esbCred.password).toString('base64');
    const url = 'https://esbcore.co.id/external/general/sales-branch-summary';
    const result = await doRequest({
      url,
      method: 'POST',
      body: {
        filterSalesDateFrom: params.saleFrom,
        filterSalesDateTo: params.saleTo
      },
      headers: {
        Authorization: `Basic ${encoded}`
      }
    });

    return result;
  } catch (error) {
    throw new ResponseError(500, 'Failed to fetch ESB sale');
  }
}

async function getSummary(req: Request) {
  const { branch_id, range } = req.query;
  const branch = await branchRepository.getById(Number(branch_id));
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : 'last_week') as DateOptions;
  const dates = getDates(opt);

  // Get ESB data
  const esbCred = esbCredentials.find((v) => v.code === branch.esb_account_code);

  if (!esbCred) {
    throw new ResponseError(400, 'Invalid ESB Credential');
  }

  const redisKey = `esb-general-ledger-pnl-${range}-branch-${branch.esb_branch_code}`;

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

  const totalProduct = await productRepository
    .createQueryBuilder('products')
    .where('products.branch_id = :branch_id', { branch_id: branch.id })
    .cache(3000)
    .getCount();

  const totalSale = await saleRepository
    .createQueryBuilder('sales')
    .where('sales.branch_id = :branch_id AND CONVERT(sales.date, DATE) IN (:dates)', {
      branch_id: branch.id,
      dates
    })
    .cache(3000)
    .getCount();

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

  const expenses = categories
    .filter((cat) => cat.type === 'expense')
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
              total_transaction_amount: mappedTransactions
                .filter((tx) => tx.item.id === rc.id)
                .reduce((acc, curr) => (acc += Number(curr.amount)), 0)
            }));

          return {
            id: record.id,
            name: record.name,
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

  const flattenedESBExpense = esbTransactions.expense.map((v) => v.items.map((t) => t.transactions)).flat(2);
  const flattenedInternalExpense = expenses.map((v) => v.items.map((t) => t.transactions)).flat(2);

  const flattenedExpense = [...flattenedESBExpense, ...flattenedInternalExpense];

  const totalExpense = [...expenses, ...esbTransactions.expense].reduce(
    (prev, curr) => (prev += curr.items.reduce((a, b) => (a += b.total_transaction_amount), 0)),
    0
  );

  const expenseData = dates.map((date) => {
    const data = flattenedExpense.filter((v) => v.date === date);

    return data.length <= 0 ? 0 : Number(data.reduce((a, b) => (a += b.amount), 0));
  });

  // Calculate total added product
  const totalAddedProduct = await productRepository
    .createQueryBuilder('products')
    .where('products.branch_id = :branch_id AND CONVERT(products.created_at, DATE) IN (:dates)', {
      branch_id: branch.id,
      dates
    })
    .cache(3000)
    .getCount();

  // Calculate product sold
  const totalProductSold = await productRepository
    .createQueryBuilder('products')
    .select(['products.id as product_id'])
    .leftJoin('products.sale_items', 'sale_items')
    .leftJoin('sale_items.sale', 'sales')
    .where('products.branch_id = :branch_id AND CONVERT(sales.date, DATE) IN (:dates)', {
      branch_id: branch.id,
      dates
    })
    .groupBy('products.id')
    .cache(3000)
    .getCount();

  // Calculate income
  const incomes = await financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .select([
      'CONVERT(financial_transactions.date, DATE) as date',
      'SUM(financial_transactions.amount) as total'
    ])
    .where(
      'financial_transactions.type = "income" AND financial_transactions.branch_id = :branch_id AND CONVERT(financial_transactions.date, DATE) IN (:dates)',
      {
        branch_id: branch.id,
        dates
      }
    )
    .groupBy('financial_transactions.date')
    .orderBy('financial_transactions.date', 'ASC')
    .cache(3000)
    .getRawMany();

  const mappedIncomeData = incomes.map((v) => ({
    date: useDayjs(v.date).format('YYYY-MM-DD'),
    amount: Number(v.total)
  }));

  const flattenedESBIncome = esbTransactions.income.map((v) => v.items.map((t) => t.transactions)).flat(2);
  const incomeData = dates.map((date) => {
    const data = [...mappedIncomeData, ...flattenedESBIncome].filter((d) => d.date === date);

    return data.length <= 0 ? 0 : Number(data.reduce((a, b) => (a += b.amount), 0));
  });

  const totalIncome = incomeData.reduce((prev, curr) => (prev += curr), 0);

  return {
    total: {
      product: totalProduct,
      sale: totalSale,
      expense: Number(totalExpense),
      income: Number(totalIncome),
      added_product: totalAddedProduct,
      product_sold: totalProductSold
    },
    chart: {
      income: {
        labels: dates,
        data: incomeData
      },
      expense: {
        labels: dates,
        data: expenseData
      }
    }
  };
}

async function getEsbSummary(req: Request) {
  const { range, branch_id } = req.query;
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : 'last_week') as DateOptions;
  const dates = getDates(opt);

  const branch = await branchRepository.getById(Number(branch_id));

  const esbCred = esbCredentials.find((v) => v.code === branch.esb_account_code);

  if (!esbCred) {
    throw new ResponseError(400, 'Invalid ESB Credential');
  }

  const esbSaleSummary = await fetchSaleSummary({
    saleFrom: dates[0],
    saleTo: dates[dates.length - 1],
    esbCred
  });
  const totalEsbSale = toArray(esbSaleSummary).reduce((prev, curr) => (prev += Number(curr.grandTotal)), 0);
  const mappedEsbData = toArray(esbSaleSummary).map((v) => {
    const arrDate = String(v.salesDate).split('-');
    const temp = arrDate[0];
    arrDate[0] = arrDate[2];
    arrDate[2] = temp;

    return {
      total: Number(v.grandTotal),
      date: arrDate.join('-')
    };
  });

  const esbSaleData = dates.map((date) => {
    const data = mappedEsbData.filter((d) => d.date === date);

    return data.length <= 0 ? 0 : Number(data.reduce((prev, curr) => (prev += curr.total), 0));
  });

  return {
    total: totalEsbSale,
    chart: {
      labels: dates,
      data: esbSaleData
    }
  };
}

async function getSummaryV2(req: Request) {
  const { branch_id, range } = req.query;
  const branch = await branchRepository.getById(Number(branch_id));
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : 'last_week') as DateOptions;
  const dates = getDates(opt);

  // Get ESB data
  const esbCred = esbCredentials.find((v) => v.code === branch.esb_account_code);

  if (!esbCred) {
    throw new ResponseError(400, 'Invalid ESB Credential');
  }

  const redisKey = `esb-general-ledger-single-summary-v2-${range}-branch-${branch.esb_branch_code}`;
  const cachedData = await useRedisClient.getData(redisKey);

  if (cachedData) {
    return JSON.parse(cachedData);
  }

  const totalProduct = await productRepository
    .createQueryBuilder('products')
    .where('products.branch_id = :branch_id', { branch_id: branch.id })
    .cache(3000)
    .getCount();

  const totalSale = await saleRepository
    .createQueryBuilder('sales')
    .where('sales.branch_id = :branch_id AND CONVERT(sales.date, DATE) IN (:dates)', {
      branch_id: branch.id,
      dates
    })
    .cache(3000)
    .getCount();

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
    .leftJoinAndSelect('financial_records.parent', 'parent')
    .where('financial_records.branch_id = :branch_id', {
      branch_id: branch.id
    })
    .getMany();

  const expenses = categories
    .filter((cat) => cat.type === 'expense')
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
              total_transaction_amount: mappedTransactions
                .filter((tx) => tx.item.id === rc.id)
                .reduce((acc, curr) => (acc += Number(curr.amount)), 0)
            }));

          return {
            id: record.id,
            name: record.name,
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

  const flattenedESBExpense = toArray(categoryESBTransactions.expense)
    .map((v) => toArray(v.items).map((t) => t.transactions))
    .flat(2);
  const flattenedInternalExpense = expenses.map((v) => v.items.map((t) => t.transactions)).flat(2);

  const flattenedExpense = [...flattenedESBExpense, ...flattenedInternalExpense];

  const totalExpense = [...expenses, ...categoryESBTransactions.expense].reduce(
    (prev, curr) => (prev += toArray(curr.items).reduce((a, b) => (a += b.total_transaction_amount), 0)),
    0
  );

  const expenseData = dates.map((date) => {
    const data = flattenedExpense.filter((v) => v.date === date);

    return data.length <= 0 ? 0 : Number(data.reduce((a, b) => (a += b.amount), 0));
  });

  // Calculate total added product
  const totalAddedProduct = await productRepository
    .createQueryBuilder('products')
    .where('products.branch_id = :branch_id AND CONVERT(products.created_at, DATE) IN (:dates)', {
      branch_id: branch.id,
      dates
    })
    .cache(3000)
    .getCount();

  // Calculate product sold
  const totalProductSold = await productRepository
    .createQueryBuilder('products')
    .select(['products.id as product_id'])
    .leftJoin('products.sale_items', 'sale_items')
    .leftJoin('sale_items.sale', 'sales')
    .where('products.branch_id = :branch_id AND CONVERT(sales.date, DATE) IN (:dates)', {
      branch_id: branch.id,
      dates
    })
    .groupBy('products.id')
    .cache(3000)
    .getCount();

  // Calculate income
  const incomes = await financialTransactionRepository
    .createQueryBuilder('financial_transactions')
    .select([
      'CONVERT(financial_transactions.date, DATE) as date',
      'SUM(financial_transactions.amount) as total'
    ])
    .where(
      'financial_transactions.type = "income" AND financial_transactions.branch_id = :branch_id AND CONVERT(financial_transactions.date, DATE) IN (:dates)',
      {
        branch_id: branch.id,
        dates
      }
    )
    .groupBy('financial_transactions.date')
    .orderBy('financial_transactions.date', 'ASC')
    .cache(3000)
    .getRawMany();

  const mappedIncomeData = incomes.map((v) => ({
    date: useDayjs(v.date).format('YYYY-MM-DD'),
    amount: Number(v.total)
  }));

  const flattenedESBIncome = toArray(categoryESBTransactions.income)
    .map((v) => toArray(v.items).map((t) => t.transactions))
    .flat(2);
  const incomeData = dates.map((date) => {
    const data = [...mappedIncomeData, ...flattenedESBIncome].filter((d) => d.date === date);

    return data.length <= 0 ? 0 : Number(data.reduce((a, b) => (a += b.amount), 0));
  });

  const totalIncome = incomeData.reduce((prev, curr) => (prev += curr), 0);

  const result = {
    total: {
      product: totalProduct,
      sale: totalSale,
      expense: Number(totalExpense),
      income: Number(totalIncome),
      added_product: totalAddedProduct,
      product_sold: totalProductSold
    },
    chart: {
      income: {
        labels: dates,
        data: incomeData
      },
      expense: {
        labels: dates,
        data: expenseData
      }
    }
  };

  // store result to redis for 30 seconds
  await useRedisClient.setData(redisKey, JSON.stringify(result), 30);

  return result;
}

export default {
  getSummary,
  getEsbSummary,
  getSummaryV2
};
