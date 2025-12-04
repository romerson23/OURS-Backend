import { esbCredentials, GET_GENERAL_LEDGER_URL } from '@src/constants';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import esbTransactionRepository from '@src/repositories/esb-transaction.repository';
import financialCategoryRepository from '@src/repositories/financial-category.repository';
import financialTransactionRepository from '@src/repositories/financial-transaction.repository';
import type { ESBAccount } from '@src/types/esb';
import { FinancialCategoryTypes } from '@src/types/financial-category';
import { type DateOptions, filterOptions, getDates } from '@src/utils/date';
import { useDayjs } from '@src/utils/dayjs';
import { IDRFormatter, toArray } from '@src/utils/helpers';
import { buildPaginationParams } from '@src/utils/pagination';
import { useRedisClient } from '@src/utils/redis';
import { doRequest } from '@src/utils/request';
import { useValidator } from '@src/utils/validator';
import { AxiosError } from 'axios';
import type { Request } from 'express';
import { z } from 'zod';

type ESBItem = {
  category: {
    id: null;
    name: string;
    type: 'income' | 'expense';
  };
  items: {
    id: string;
    name: string;
    is_child: boolean;
    children: any[];
    transactions: {
      id: null;
      amount: number;
      date: string;
      percentage?: number;
    }[];
    formatted_total_transaction_amount: string;
    total_transaction_amount: number;
  }[];
};

type PercentageItem = { id: string; percentage: number };

type CoA = {
  id: string;
  name: string;
  type: 'income' | 'expense';
  items: string[] | PercentageItem[];
};

const defaultCOA: CoA[] = [
  {
    id: '4 1 01 00',
    name: 'ESB Sales',
    type: 'income',
    items: ['4 1 01 01', '4 1 01 02', '4 1 01 03']
  },
  {
    id: '4 1 03 00',
    name: 'ESB Discount',
    type: 'expense',
    items: ['4 1 03 01', '4 1 03 02', '4 1 03 03']
  },
  // {
  //   id: '5 1 01 00',
  //   name: 'ESB COGS',
  //   type: 'expense',
  //   items: ['5 1 01 01', '5 1 01 02', '5 1 01 03']
  // },
  {
    id: 'F&B COGS',
    name: 'F&B COGS',
    type: 'expense',
    items: [
      { id: '4 1 01 01', percentage: 34 },
      { id: '4 1 01 02', percentage: 30 }
    ]
  }
];

const accountNumbers = new Set(
  defaultCOA.reduce((prev: string[], curr) => {
    if (typeof curr.items[0] === 'string') {
      prev.push(...(curr.items as string[]));
    }

    if (typeof curr.items[0] === 'object') {
      prev.push(...(curr.items as PercentageItem[]).map((v) => v.id));
    }

    return prev;
  }, [])
);

const saleValidation = z
  .object({
    sale_date_from: z.string().date(),
    sale_date_to: z.string().date(),
    branch_id: z.coerce.number({ message: 'Is not valid' }).min(1, 'Is required')
  })
  .refine((data) => useDayjs(data.sale_date_from).isBefore(useDayjs(data.sale_date_to)), {
    path: ['sale_date_from'],
    message: 'Must be less than sale_date_to'
  });

type SaleForm = z.infer<typeof saleValidation>;

async function getAuthToken(cred: ESBAccount) {
  const { result } = await doRequest({
    url: 'https://services.esb.co.id/core/auth/login',
    method: 'POST',
    body: {
      username: cred.username,
      password: cred.password
    }
  });

  const token = result.accessToken;
  await useRedisClient.setData(`esb-auth-token-${cred.code}`, token, 800);

  return token;
}

const parseToNumber = (val: string): number => parseInt(String(val).replace(/,.*$/, '').replaceAll('.', ''));

async function fetchProduct(req: Request, esbCred: ESBAccount) {
  try {
    const { page, limit, search } = buildPaginationParams(req);

    const accessToken =
      (await useRedisClient.getData(`esb-auth-token-${esbCred.code}`)) ?? (await getAuthToken(esbCred));

    const url = 'https://services.esb.co.id/core/product/list';
    const { result } = await doRequest({
      url,
      method: 'GET',
      query: { page, limit, productName: search },
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    return result;
  } catch (error) {
    if (error instanceof AxiosError && error.response?.status === 401) {
      await getAuthToken(esbCred);
      await fetchProduct(req, esbCred);
    } else {
      throw new ResponseError(500, 'Failed to fetch ESB product');
    }
  }
}

async function fetchSale(req: Request, payload: SaleForm, esbCred: ESBAccount) {
  try {
    const { page } = buildPaginationParams(req);

    const encoded = Buffer.from(esbCred.username + ':' + esbCred.password).toString('base64');
    const url = 'https://esbcore.co.id/external/general/sales-head';
    const result = await doRequest({
      url,
      method: 'POST',
      query: { page },
      body: {
        filterSalesDateFrom: payload.sale_date_from,
        filterSalesDateTo: payload.sale_date_to
      },
      headers: {
        Authorization: `Basic ${encoded}`
      },
      isRawData: true
    });

    const data = {
      page: parseInt(result.headers['x-pagination-current-page'], 10),
      total: parseInt(result.headers['x-pagination-total-count'], 10),
      limit: parseInt(result.headers['x-pagination-per-page'], 10),
      rows: result.data
    };

    return data;
  } catch (error) {
    throw new ResponseError(500, 'Failed to fetch ESB sale');
  }
}

async function fetchBranch(cred: ESBAccount) {
  try {
    const token = (await useRedisClient.getData(`esb-auth-token-${cred.code}`)) as string;
    const accessToken = token || (await getAuthToken(cred));

    const url = 'https://services.esb.co.id/core/branch';
    const { result } = await doRequest({
      url,
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    return result;
  } catch (error: any) {
    if (error instanceof AxiosError && error.response?.status === 401) {
      await getAuthToken(cred);
      await fetchBranch(cred);
    } else {
      throw new ResponseError(500, 'Failed to fetch ESB branch');
    }
  }
}

async function fetchGeneralLedger(params: { dates: string[]; branchCode: string; esbCred: ESBAccount }) {
  try {
    const mappedQuery = [...accountNumbers].map((v) => ({
      accountNo: v,
      costCenter: 'Yes',
      branchCode: params.branchCode,
      limit: 9999
    }));

    const mappedRequest = params.dates.reduce<Promise<any>[]>((prev, curr) => {
      for (const q of mappedQuery) {
        prev.push(
          doRequest({
            url: GET_GENERAL_LEDGER_URL,
            method: 'GET',
            query: {
              startPeriod: curr,
              endPeriod: curr,
              ...q
            },
            headers: {
              Authorization: `Bearer ${params.esbCred.apiKey}`
            }
          })
        );
      }

      return prev;
    }, []);

    const result = await Promise.all(mappedRequest);

    const data = result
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
          .filter((v) => accountNumbers.has(v.accountNo))
      )
      .flat(2);

    const coa = [
      ...defaultCOA,
      ...(params.branchCode === 'AMP'
        ? [
            {
              id: 'RENT LAND PERCENTAGE',
              name: 'Rent Land Percentage',
              type: 'expense',
              items: [
                { id: '4 1 01 01', percentage: 10 },
                { id: '4 1 01 02', percentage: 10 },
                { id: '4 1 01 03', percentage: 10 }
              ]
            }
          ]
        : [])
    ];

    const coaResult = coa.map((item) => {
      const items: ESBItem['items'] = [];

      if (item.id === 'F&B COGS') {
        const percentageItems = item.items.reduce((prev: ESBItem['items'], curr) => {
          const currentItem = curr as PercentageItem;
          const items = data.filter(
            (v) => v.accountNo === currentItem.id && v.transactionType !== 'Opening Balance'
          );

          const isItemExists = prev.filter((v) => v.id === currentItem.id).length > 0;

          if (!isItemExists && items.length > 0) {
            const transactions = items.reduce((prev: ESBItem['items'][number]['transactions'], curr) => {
              const amount =
                (items
                  .filter((v) => v.date === curr.date)
                  .reduce((a, b) => (a += parseToNumber(b.creditAmount)), 0) *
                  currentItem.percentage) /
                100;
              const isTxExist = prev.filter((v) => v.date === curr.date).length > 0;

              if (!isTxExist) {
                prev.push({
                  id: null,
                  amount,
                  date: curr.date,
                  percentage: currentItem.percentage
                });
              }

              return prev;
            }, []);

            const total_transaction_amount = transactions.reduce((prev, curr) => (prev += curr.amount), 0);

            prev.push({
              id: currentItem.id,
              name: items[0].accountDescription,
              is_child: false,
              children: [],
              transactions,
              formatted_total_transaction_amount: IDRFormatter(total_transaction_amount),
              total_transaction_amount
            });
          }

          return prev;
        }, []);

        items.push(...percentageItems);
      } else if (item.id === 'RENT LAND PERCENTAGE' && params.branchCode === 'AMP') {
        const ids = new Set(item.items.map((val) => (val as PercentageItem).id));
        const datas = data.filter((v) => ids.has(v.accountNo) && v.transactionType !== 'Opening Balance');

        const transactions = datas.reduce((a: ESBItem['items'][number]['transactions'], curr) => {
          const amount =
            (datas
              .filter((v) => v.date === curr.date)
              .reduce((a, b) => (a += parseToNumber(b.creditAmount)), 0) *
              10) /
            100;
          const isTxExist = a.filter((v) => v.date === curr.date).length > 0;
          if (!isTxExist) {
            a.push({
              id: null,
              amount,
              date: curr.date,
              percentage: 10
            });
          }
          return a;
        }, []);

        const total_transaction_amount = transactions.reduce((prev, curr) => (prev += curr.amount), 0);

        items.push({
          id: item.id,
          name: item.name,
          is_child: false,
          children: [],
          transactions,
          formatted_total_transaction_amount: IDRFormatter(total_transaction_amount),
          total_transaction_amount
        });
      } else {
        const nonPercentageItems = item.items.reduce((prev: ESBItem['items'], curr) => {
          const key = curr;
          const items = data.filter((v) => v.accountNo === key && v.transactionType !== 'Opening Balance');

          const isItemExists = prev.filter((v) => v.id === key).length > 0;

          if (!isItemExists && items.length > 0) {
            const transactions = items.reduce((prev: ESBItem['items'][number]['transactions'], curr) => {
              const amount = items
                .filter((v) => v.date === curr.date)
                .reduce(
                  (a, b) => (a += parseToNumber(item.type === 'income' ? b.creditAmount : b.debitAmount)),
                  0
                );
              const isTxExist = prev.filter((v) => v.date === curr.date).length > 0;

              if (!isTxExist) {
                prev.push({
                  id: null,
                  amount,
                  date: curr.date
                });
              }

              return prev;
            }, []);

            const total_transaction_amount = transactions.reduce((prev, curr) => (prev += curr.amount), 0);

            prev.push({
              id: curr as string,
              name: items[0].accountDescription,
              is_child: false,
              children: [],
              transactions,
              formatted_total_transaction_amount: IDRFormatter(total_transaction_amount),
              total_transaction_amount
            });
          }

          return prev;
        }, []);

        items.push(...nonPercentageItems);
      }

      const total_transaction_amount_per_category = items.reduce(
        (prev, curr) => (prev += curr.total_transaction_amount),
        0
      );

      return {
        category: {
          id: item.id,
          name: item.name,
          type: item.type
        },
        items,
        formatted_total_transaction_amount_per_category: IDRFormatter(total_transaction_amount_per_category),
        total_transaction_amount_per_category
      };
    });

    const esbData = {
      income: coaResult.filter((v) => v.category.type === 'income'),
      expense: coaResult.filter((v) => v.category.type === 'expense')
    };

    return esbData;
  } catch (error: any) {
    throw new ResponseError(500, 'Failed to fetch ESB general ledger');
  }
}

async function getProductList(req: Request) {
  const { branch_id } = req.query;

  const branch = await branchRepository.getById(Number(branch_id));

  const esbCred = esbCredentials.find((v) => v.code === branch.esb_account_code);

  if (!esbCred) {
    throw new ResponseError(400, 'Invalid ESB Credential');
  }

  const result = await fetchProduct(req, esbCred);

  const data = {
    page: result.page,
    limit: result.limit,
    total: result.count,
    rows: toArray(result.data).map((row) => ({
      id: row.productID,
      name: row.productName,
      code: row.productCode,
      category: {
        id: row.categoryID,
        name: row.categoryName
      },
      sub_category: {
        id: row.subCategoryID,
        name: row.subCategoryName
      },
      category_type: {
        id: row.categoryTypeID,
        name: row.categoryTypeName
      }
    }))
  };

  return data;
}

async function getSaleList(req: Request) {
  const parsedBody = useValidator<SaleForm>({
    data: req.body,
    schema: saleValidation
  });

  const branch = await branchRepository.getById(Number(parsedBody?.branch_id));

  const esbCred = esbCredentials.find((v) => v.code === branch.esb_account_code);

  if (!esbCred) {
    throw new ResponseError(400, 'Invalid ESB Credential');
  }

  const result = await fetchSale(req, parsedBody as SaleForm, esbCred);

  const rows = toArray(result.rows).map((item) => ({
    sale_number: item.salesNum,
    bill_number: item.billNum,
    date: item.salesDate,
    branch: {
      code: item.branchCode,
      name: item.branchName
    },
    table: {
      id: item.tableID,
      name: item.tableName
    },
    grand_total: item.grandTotal,
    status: item.statusName
  }));

  return {
    ...result,
    rows
  };
}

async function getBranchList() {
  const response = await Promise.all(
    esbCredentials.map(async (cred) => {
      const rawBranches = await fetchBranch(cred);

      return toArray(rawBranches).map((branch) => ({
        ...branch,
        branchName: `${branch.branchName} (${cred.code})`,
        code: cred.code
      }));
    })
  );

  const branches = response.flat(2);

  const data = {
    count: toArray(branches).length,
    rows: branches
  };

  return data;
}

async function getGeneralLedger(req: Request) {
  const { range, branch_code, start_date, end_date } = req.query;

  const branch = await branchRepository.findOne({
    where: {
      esb_branch_code: branch_code as string
    }
  });

  if (!branch) throw new ResponseError(404, 'Branch is not found');

  const esbCred = esbCredentials.find((v) => v.code === branch.esb_account_code);

  if (!esbCred) {
    throw new ResponseError(400, 'Invalid ESB Credential');
  }

  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : 'last_week') as DateOptions;
  const dates = getDates('custom', {
    startDate: start_date as string,
    endDate: end_date as string
  });

  const redisKey = `esb-general-ledger-${opt !== 'custom' ? range : start_date + '-to-' + end_date}-branch-${branch.esb_branch_code}`;

  const cachedData = await useRedisClient.getData(redisKey);

  if (cachedData) {
    return JSON.parse(cachedData);
  }

  const result = await fetchGeneralLedger({
    esbCred,
    dates,
    branchCode: branch.esb_branch_code
  });

  // store result to redis for 30 seconds
  await useRedisClient.setData(redisKey, JSON.stringify(result), 30);

  return result;
}

async function getGeneralLedgerSummary(req: Request) {
  const { range, start_date, end_date } = req.query;
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : 'last_week') as DateOptions;
  const dates = getDates(opt, {
    startDate: start_date as string,
    endDate: end_date as string
  });

  if (dates.length > 31) {
    throw new ResponseError(400, 'Please select date range with a maximum of 31 days ');
  }

  const redisKey = `esb-general-ledger-summary-${range !== 'custom' ? range : start_date + '-to-' + end_date}`;

  const cachedData = await useRedisClient.getData(redisKey);

  if (cachedData) {
    return JSON.parse(cachedData);
  }

  const branches = await branchRepository.find();

  const mappedBranches = branches.map((v) => ({
    id: v.id,
    name: v.name,
    esb_account_code: v.esb_account_code,
    esb_branch_code: v.esb_branch_code,
    esb_branch_name: v.esb_branch_name
  }));

  const mappedRequest = mappedBranches.map(async (v) => {
    const categories = await financialCategoryRepository
      .createQueryBuilder('financial_categories')
      .leftJoinAndSelect('financial_categories.financial_records', 'financial_records')
      .leftJoinAndSelect('financial_records.parent', 'parent')
      .where('financial_records.branch_id = :branch_id', {
        branch_id: v.id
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
        branch_id: v.id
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

    const categoryTransactions = FinancialCategoryTypes.reduce((prev: Record<string, any>, curr) => {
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

    const esbCred = esbCredentials.find((cred) => cred.code === v.esb_account_code);

    if (!esbCred) {
      throw new ResponseError(400, `Invalid ESB Credential for branch ${v.name}`);
    }

    // Get ESB General Ledger data
    const esbGeneralLedger = await fetchGeneralLedger({
      esbCred,
      dates,
      branchCode: v.esb_branch_code
    });

    return {
      branch: v.name,
      income: [...categoryTransactions.income, ...esbGeneralLedger.income],
      expense: [...categoryTransactions.expense, ...esbGeneralLedger.expense]
    };
  });

  const response = await Promise.all(mappedRequest);

  const result = response.reduce((prev: Record<string, any>, curr) => {
    const totalRevenue = curr.income.reduce((a, b) => (a += b.total_transaction_amount_per_category), 0);
    const totalExpense = curr.expense.reduce((a, b) => (a += b.total_transaction_amount_per_category), 0);
    const profit = totalRevenue - totalExpense;

    prev.push({
      name: curr.branch,
      revenue: totalRevenue,
      expense: totalExpense,
      profit
    });

    return prev;
  }, []);

  // store result to redis for 30 seconds
  await useRedisClient.setData(redisKey, JSON.stringify(result), 30);

  return result;
}

async function getTotalSales(params: { dates: string[]; branchCode: string; esbCred: ESBAccount }) {
  const listSales = defaultCOA.find((v) => v.name === 'ESB Sales');

  if (!listSales) return [];

  const mappedQuery = [...listSales.items].map((v) => ({
    accountNo: v,
    costCenter: 'Yes',
    branchCode: params.branchCode,
    limit: 9999
  }));

  const mappedRequest = params.dates.reduce<Promise<any>[]>((prev, curr) => {
    for (const q of mappedQuery) {
      prev.push(
        doRequest({
          url: GET_GENERAL_LEDGER_URL,
          method: 'GET',
          query: {
            startPeriod: curr,
            endPeriod: curr,
            ...q
          },
          headers: {
            Authorization: `Bearer ${params.esbCred.apiKey}`
          }
        })
      );
    }

    return prev;
  }, []);

  const result = await Promise.all(mappedRequest);

  const data = result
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

  const groupedTotal = params.dates.reduce((prev: { date: string; total: number }[], curr) => {
    const items = data.filter((v) => v.date === curr);

    if (items.length > 0) {
      prev.push({
        date: curr,
        total: items.reduce((a, b) => (a += parseToNumber(b.creditAmount)), 0)
      });
    }

    return prev;
  }, []);

  return groupedTotal;
}

async function getGeneralLedgerSummaryV2(req: Request) {
  const { range, start_date, end_date } = req.query;
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : 'last_week') as DateOptions;
  const dates = getDates(opt, {
    startDate: start_date as string,
    endDate: end_date as string
  });

  if (dates.length > 31) {
    throw new ResponseError(400, 'Please select date range with a maximum of 31 days ');
  }

  const redisKey = `esb-general-ledger-batch-summary-v2-${range !== 'custom' ? range : start_date + '-to-' + end_date}`;

  const cachedData = await useRedisClient.getData(redisKey);

  if (cachedData) {
    return JSON.parse(cachedData);
  }

  const branches = await branchRepository.find();

  const mappedBranches = branches.map((v) => ({
    id: v.id,
    name: v.name,
    esb_account_code: v.esb_account_code,
    esb_branch_code: v.esb_branch_code,
    esb_branch_name: v.esb_branch_name
  }));

  const mappedRequest = mappedBranches.map(async (branch) => {
    const categories = await financialCategoryRepository
      .createQueryBuilder('financial_categories')
      .leftJoinAndSelect('financial_categories.financial_percentages', 'financial_percentages')
      .where('financial_percentages.branch_id = :branch_id', {
        branch_id: branch.id
      })
      .getMany();

    const esbCred = esbCredentials.find((cred) => cred.code === branch.esb_account_code);

    if (!esbCred) {
      throw new ResponseError(400, `Invalid ESB Credential for branch ${branch.name}`);
    }

    // Fetch only total sales
    const totalSalesRedisKey = `esb-total-sales-pnl-${opt !== 'custom' ? range : start_date + '-to-' + end_date}-branch-${branch.esb_branch_code}`;
    let totalSales: Awaited<ReturnType<typeof getTotalSales>>;
    const cachedTotalSales = await useRedisClient.getData(totalSalesRedisKey);

    if (cachedTotalSales) {
      totalSales = JSON.parse(cachedTotalSales);
    } else {
      totalSales = await getTotalSales({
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

    const percentageExpense = categories.map((category) => {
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
        total_transaction_amount_per_category: items.reduce(
          (prev, curr) => (prev += curr.total_transaction_amount),
          0
        )
      };
    });

    // Fetch all general ledger
    const redisKey = `esb-general-ledger-pnl-${opt !== 'custom' ? range : start_date + '-to-' + end_date}-branch-${branch.esb_branch_code}`;

    const cachedData = await useRedisClient.getData(redisKey);
    let esbTransactions: Awaited<ReturnType<typeof fetchGeneralLedger>>;

    if (cachedData) {
      esbTransactions = JSON.parse(cachedData);
    } else {
      esbTransactions = await fetchGeneralLedger({
        dates,
        branchCode: branch.esb_branch_code,
        esbCred
      });
      // store result to redis for 30 seconds
      await useRedisClient.setData(redisKey, JSON.stringify(esbTransactions), 30);
    }

    console.dir({ percentageExpense }, { depth: 5 });

    return {
      branch: branch.name,
      income: [...esbTransactions.income],
      expense: [...esbTransactions.expense, ...percentageExpense]
    };
  });

  const response = await Promise.all(mappedRequest);

  const result = response.reduce((prev: Record<string, any>, curr) => {
    const totalRevenue = curr.income.reduce((a, b) => (a += b.total_transaction_amount_per_category), 0);
    const totalExpense = curr.expense.reduce((a, b) => (a += b.total_transaction_amount_per_category), 0);
    const profit = totalRevenue - totalExpense;

    prev.push({
      name: curr.branch,
      revenue: totalRevenue,
      expense: totalExpense,
      profit
    });

    return prev;
  }, []);

  // store result to redis for 30 seconds
  await useRedisClient.setData(redisKey, JSON.stringify(result), 30);

  return result;
}

async function getGeneralLedgerSummaryV3(req: Request) {
  const { range, start_date, end_date } = req.query;
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : 'last_week') as DateOptions;
  const dates = getDates(opt, {
    startDate: start_date as string,
    endDate: end_date as string
  });

  if (dates.length > 31) {
    throw new ResponseError(400, 'Please select date range with a maximum of 31 days ');
  }

  const redisKey = `esb-general-ledger-summary-v3-${range !== 'custom' ? range : start_date + '-to-' + end_date}`;

  const cachedData = await useRedisClient.getData(redisKey);

  if (cachedData) {
    return JSON.parse(cachedData);
  }

  const branches = await branchRepository.find();

  const mappedBranches = branches.map((v) => ({
    id: v.id,
    name: v.name,
    esb_account_code: v.esb_account_code,
    esb_branch_code: v.esb_branch_code,
    esb_branch_name: v.esb_branch_name
  }));

  const mappedRequest = mappedBranches.map(async (branch) => {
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

    const categoryTransactions = FinancialCategoryTypes.reduce((prev: Record<string, any>, curr) => {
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
        .map((category) => {
          const items = category.esb_records.map((record) => {
            const total_transaction_amount = mappedESBTransactions
              .filter((tx) => tx.item.id === record.id)
              .reduce((acc, curr) => (acc += Number(curr.amount)), 0);

            return {
              id: record.id,
              name: record.name,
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

    return {
      branch: branch.name,
      income: [...categoryTransactions.income, ...categoryESBTransactions.income],
      expense: [...categoryTransactions.expense, ...categoryESBTransactions.expense]
    };
  });

  const response = await Promise.all(mappedRequest);

  const result = response.reduce((prev: Record<string, any>, curr) => {
    const totalRevenue = curr.income.reduce((a, b) => (a += b.total_transaction_amount_per_category), 0);
    const totalExpense = curr.expense.reduce((a, b) => (a += b.total_transaction_amount_per_category), 0);
    const profit = totalRevenue - totalExpense;

    prev.push({
      name: curr.branch,
      revenue: totalRevenue,
      expense: totalExpense,
      profit
    });

    return prev;
  }, []);

  // store result to redis for 30 seconds
  await useRedisClient.setData(redisKey, JSON.stringify(result), 30);

  return result;
}

export default {
  getProductList,
  getSaleList,
  getBranchList,
  fetchGeneralLedger,
  getGeneralLedger,
  getGeneralLedgerSummary,
  getTotalSales,
  getGeneralLedgerSummaryV2,
  getGeneralLedgerSummaryV3
};
