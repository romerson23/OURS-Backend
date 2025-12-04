import dataSource from '@src/db/data-source';
import { AiChat } from '@src/db/entities/ai_chat.entity';
import ResponseError from '@src/error';
import esbTransactionRepository from '@src/repositories/esb-transaction.repository';
import financialTransactionRepository from '@src/repositories/financial-transaction.repository';
import { useDayjs } from '@src/utils/dayjs';
import { openAIClient } from '@src/utils/openai';
import { buildPaginationParams } from '@src/utils/pagination';
import { useRedisClient } from '@src/utils/redis';
import { useValidator } from '@src/utils/validator';
import type { Request, Response } from 'express';
import { IsNull } from 'typeorm';
import { z } from 'zod';

const inputSchema = z.object({
  question: z.string().min(1, 'Is required')
});

const aiChatRepository = dataSource.getRepository(AiChat);

type InputSchema = z.infer<typeof inputSchema>;
type Transaction = {
  date: Date;
  branch: {
    id: number;
    name: string;
  };
  record: {
    id: number;
    name: string;
  };
  category: {
    id: number;
    name: string;
  };
  type: 'income' | 'expense';
  amount: number;
};

type AnalyzeQuery = ReturnType<typeof analyzeQuery>;
type ParsedQuestion = {
  lang: string;
  message: string;
  is_related: boolean;
};

function analyzeQuery(question: string) {
  const q = question.toLowerCase();

  return {
    type: detectQueryType(q),
    timeframe: detectTimeframe(q),
    branch: detectBranch(q),
    category: detectCategory(q),
    recordType: detectRecordType(q),
    metricType: detectMetricType(q)
  };
}

function detectQueryType(q: string) {
  const queryComponents = {
    isListQuery: /\b(lists?|all|show me|get all)\b/i.test(q),
    isRevenueQuery: /\b(revenues?|incomes?|sales)\b/i.test(q),
    isExpenseQuery: /\b(expenses?|costs?|spending)\b/i.test(q),
    isProfitQuery: /\b(profits?|losses?|net)\b/i.test(q),
    isBranchQuery: /\b(branches?|locations?)\b/i.test(q),
    isCategoryQuery: /\b(categories|category|types?)\b/i.test(q),
    isRecordQuery: /\b(records?|transactions?)\b/i.test(q),
    isComparisonQuery: /\b(compare|vs|versus)\b/i.test(q),
    isTrendQuery: /\b(trends?|growth|changes?)\b/i.test(q),
    isAnalysisQuery: /\b(analyze|analysis|insights?)\b/i.test(q)
  };

  // Handle compound queries (e.g., "get revenue and list transactions")
  if (queryComponents.isRevenueQuery && queryComponents.isRecordQuery) {
    return 'list_revenue_transactions';
  }
  if (queryComponents.isExpenseQuery && queryComponents.isRecordQuery) {
    return 'list_expense_transactions';
  }
  if (queryComponents.isProfitQuery && queryComponents.isRecordQuery) {
    return 'list_profit_transactions';
  }
  if (queryComponents.isBranchQuery) {
    return 'list_branches';
  }
  if (queryComponents.isCategoryQuery) {
    return 'list_categories';
  }
  if (queryComponents.isRecordQuery) {
    return 'list_transactions';
  }
  if (queryComponents.isRevenueQuery) {
    return 'list_revenue';
  }
  if (queryComponents.isExpenseQuery) {
    return 'list_expenses';
  }
  return 'list_general';
}

function detectTimeframe(q: string) {
  if (q.includes('yesterday')) return 'yesterday';
  if (q.includes('today')) return 'today';
  if (q.includes('this week')) return 'this_week';
  if (q.includes('last week')) return 'last_week';
  if (q.includes('this month')) return 'this_month';
  if (q.includes('last month')) return 'last_month';
  if (q.includes('this quarter')) return 'this_quarter';
  if (q.includes('last quarter')) return 'last_quarter';
  if (q.includes('this year')) return 'this_year';
  if (q.includes('last year')) return 'last_year';

  // Check for specific dates or months
  const months = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december'
  ];
  for (const month of months) {
    if (q.includes(month)) return `month_${month}`;
  }

  return 'all_time';
}

function detectBranch(q: string) {
  // Extract branch names from quotes or common patterns
  const branchPatterns = [
    /branch\s*["'`]([^"'`]+)["'`]/i,
    /from\s*["'`]([^"'`]+)["'`]/i,
    /in\s*["'`]([^"'`]+)["'`]/i,
    /at\s*["'`]([^"'`]+)["'`]/i
  ];

  for (const pattern of branchPatterns) {
    const match = q.match(pattern);
    if (match) return match[1];
  }

  return null;
}

function detectCategory(q: string) {
  // Common financial categories
  const categories = [
    'sales',
    'marketing',
    'operations',
    'hr',
    'finance',
    'admin',
    'rent',
    'utilities',
    'supplies',
    'inventory',
    'equipment'
  ];

  for (const category of categories) {
    if (q.includes(category)) return category;
  }

  return null;
}

function detectRecordType(q: string) {
  if (q.includes('income') || q.includes('revenue')) return 'income';
  if (q.includes('expense') || q.includes('cost')) return 'expense';
  return null;
}

function detectMetricType(q: string) {
  if (q.includes('total') || q.includes('sum')) return 'total';
  if (q.includes('average') || q.includes('avg')) return 'average';
  if (q.includes('highest') || q.includes('max')) return 'max';
  if (q.includes('lowest') || q.includes('min')) return 'min';
  if (q.includes('count') || q.includes('number')) return 'count';
  return 'total';
}

function prepareDataForQuery(transactions: Transaction[], analysis: AnalyzeQuery) {
  let filteredData = [...transactions];
  let context = '';

  // Filter by timeframe
  if (analysis.timeframe !== 'all_time') {
    filteredData = filterByTimeframe(filteredData, analysis.timeframe);
    context += `Timeframe: ${analysis.timeframe.replace('_', ' ')}\n`;
  }

  // Filter by branch
  if (analysis.branch) {
    filteredData = filteredData.filter((tx) =>
      tx.branch.name.toLowerCase().includes((analysis.branch ?? '').toLowerCase())
    );
    context += `Branch: ${analysis.branch}\n`;
  }

  // Filter by record type
  if (analysis.recordType) {
    filteredData = filteredData.filter((tx) => tx.type === analysis.recordType);
    context += `Type: ${analysis.recordType}\n`;
  }

  // Prepare data based on query type
  switch (analysis.type) {
    case 'list_branches':
      return prepareListBranchesData(transactions, context);
    case 'list_categories':
      return prepareListCategoriesData(filteredData, context);
    case 'list_transactions':
      return prepareListTransactionsData(filteredData, context);
    case 'list_revenue':
      return prepareListRevenueData(filteredData, context);
    case 'list_expenses':
      return prepareListExpensesData(filteredData, context);
    case 'list_revenue_transactions':
      return prepareListRevenueTransactionsData(filteredData, context);
    case 'list_expense_transactions':
      return prepareListExpenseTransactionsData(filteredData, context);
    case 'list_profit_transactions':
      return prepareListProfitTransactionsData(filteredData, context);
    case 'list_general':
      return prepareListData(filteredData, analysis, context);
    case 'analyze_revenue':
      return prepareAnalyzeRevenueData(filteredData, context);
    case 'analyze_expenses':
      return prepareAnalyzeExpensesData(filteredData, context);
    case 'analyze_profit':
      return prepareAnalyzeProfitData(filteredData, context);
    case 'compare_branches':
      return prepareCompareBranchesData(transactions, context);
    case 'compare_categories':
      return prepareCompareCategoriesData(filteredData, context);
    case 'compare_revenue':
      return prepareCompareRevenueData(filteredData, context);
    case 'compare_expenses':
      return prepareCompareExpensesData(filteredData, context);
    case 'trend_revenue':
      return prepareTrendRevenueData(filteredData, context);
    case 'trend_expenses':
      return prepareTrendExpensesData(filteredData, context);
    case 'trend_profit':
      return prepareTrendProfitData(filteredData, context);
    case 'revenue':
      return prepareRevenueData(filteredData, context);
    case 'expense':
      return prepareExpenseData(filteredData, context);
    case 'profit_loss':
      return prepareProfitData(filteredData, context);
    case 'branch':
      return prepareBranchData(transactions, context);
    case 'category':
      return prepareCategoryData(filteredData, context);
    case 'comparison':
      return prepareComparisonData(filteredData, analysis, context);
    case 'trend':
      return prepareTrendData(filteredData, context);
    default:
      return prepareGeneralData(filteredData, context);
  }
}

function filterByTimeframe(transactions: Transaction[], timeframe: string) {
  const now = new Date();
  let startDate, endDate;

  switch (timeframe) {
    case 'yesterday':
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 1);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(startDate);
      endDate.setHours(23, 59, 59, 999);
      break;

    case 'today':
      startDate = new Date(now);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      break;

    case 'this_week':
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - startDate.getDay());
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      break;

    case 'last_week':
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - startDate.getDay() - 7);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 6);
      endDate.setHours(23, 59, 59, 999);
      break;

    case 'this_month':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate = new Date(now);
      break;

    case 'last_month':
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      endDate = new Date(now.getFullYear(), now.getMonth(), 0);
      break;

    case 'this_year':
      startDate = new Date(now.getFullYear(), 0, 1);
      endDate = new Date(now);
      break;

    case 'last_year':
      startDate = new Date(now.getFullYear() - 1, 0, 1);
      endDate = new Date(now.getFullYear() - 1, 11, 31);
      break;

    default:
      return transactions;
  }

  return transactions.filter((tx) => {
    const txDate = new Date(tx.date);
    return txDate >= startDate && txDate <= endDate;
  });
}

function prepareListData(transactions: Transaction[], analysis: AnalyzeQuery, context: string) {
  if (analysis.type === 'list') {
    const branches = [...new Set(transactions.map((tx) => tx.branch.name))];
    return {
      context: `${context}Available branches: ${branches.join(', ')}`
    };
  }

  const limitedData = transactions.slice(0, 5000); // Limit for token efficiency
  return {
    context: `${context} Please analyze the following JSON transactions data:\n${JSON.stringify(
      limitedData.map((tx) => ({
        name: tx.record.name,
        category: tx.category.name,
        amount: tx.amount,
        date: tx.date,
        type: tx.type,
        branch: tx.branch.name
      }))
    )}`
  };
}

function prepareRevenueData(transactions: Transaction[], context: string) {
  const revenueData = transactions.filter((tx) => tx.type === 'income');
  const totalRevenue = revenueData.reduce((sum, tx) => sum + tx.amount, 0);
  const byCategory = groupByCategory(revenueData);
  const byBranch = groupByBranch(revenueData);

  return {
    context: `${context}Revenue Summary:
      Total Revenue: ${totalRevenue}
      By Category: ${JSON.stringify(byCategory)}
      By Branch: ${JSON.stringify(byBranch)}`
  };
}

function prepareBranchData(transactions: Transaction[], context: string) {
  const branches = [...new Set(transactions.map((tx) => tx.branch.name))];
  const branchSummary = branches.map((branch) => {
    const branchTxs = transactions.filter((tx) => tx.branch.name === branch);
    const revenue = branchTxs.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
    const expense = branchTxs.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0);
    return { branch, revenue, expense, profit: revenue - expense };
  });

  return {
    context: `${context}Branch Data: ${JSON.stringify(branchSummary)}`
  };
}

function prepareCategoryData(transactions: Transaction[], context: string) {
  const categories = [...new Set(transactions.map((tx) => tx.category.name))];
  const categorySummary = categories.map((category) => {
    const categoryTxs = transactions.filter((tx) => tx.category.name === category);
    const total = categoryTxs.reduce((sum, tx) => sum + tx.amount, 0);
    const count = categoryTxs.length;
    return { category, total, count };
  });

  return {
    context: `${context}Category Data: ${JSON.stringify(categorySummary)}`
  };
}

function prepareComparisonData(transactions: Transaction[], analysis: AnalyzeQuery, context: string) {
  // This would need more complex logic based on what's being compared
  return prepareGeneralData(transactions, context);
}

function prepareTrendData(transactions: Transaction[], context: string) {
  const monthlyData = transactions.reduce((acc: Record<string, any>, tx) => {
    const month = new Date(tx.date).toISOString().slice(0, 7);
    if (!acc[month]) acc[month] = { revenue: 0, expense: 0 };
    acc[month][tx.type === 'income' ? 'revenue' : 'expense'] += tx.amount;
    return acc;
  }, {});

  return {
    context: `${context}Monthly Trend: ${JSON.stringify(monthlyData)}`
  };
}

function prepareGeneralData(transactions: Transaction[], context: string) {
  const summary = {
    totalTransactions: transactions.length,
    totalRevenue: transactions.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0),
    totalExpenses: transactions.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0),
    branches: [...new Set(transactions.map((tx) => tx.branch.name))],
    categories: [...new Set(transactions.map((tx) => tx.category.name))]
  };

  return {
    context: `${context}General Summary: ${JSON.stringify(summary)}`
  };
}

function groupByCategory(transactions: Transaction[]) {
  return transactions.reduce((acc: Record<string, any>, tx) => {
    const category = tx.category.name;
    acc[category] = (acc[category] || 0) + tx.amount;
    return acc;
  }, {});
}

function groupByBranch(transactions: Transaction[]) {
  return transactions.reduce((acc: Record<string, any>, tx) => {
    const branch = tx.branch.name;
    acc[branch] = (acc[branch] || 0) + tx.amount;
    return acc;
  }, {});
}

function prepareExpenseData(transactions: Transaction[], context: string) {
  const expenseData = transactions.filter((tx) => tx.type === 'expense');
  const totalExpense = expenseData.reduce((sum, tx) => sum + tx.amount, 0);
  const byCategory = groupByCategory(expenseData);
  const byBranch = groupByBranch(expenseData);

  return {
    context: `${context}Expense Summary:
      Total Expenses: ${totalExpense}
      By Category: ${JSON.stringify(byCategory)}
      By Branch: ${JSON.stringify(byBranch)}`
  };
}

function prepareProfitData(transactions: Transaction[], context: string) {
  const revenueData = transactions.filter((tx) => tx.type === 'income');
  const expenseData = transactions.filter((tx) => tx.type === 'expense');

  const totalRevenue = revenueData.reduce((sum, tx) => sum + tx.amount, 0);
  const totalExpenses = expenseData.reduce((sum, tx) => sum + tx.amount, 0);
  const netProfit = totalRevenue - totalExpenses;
  const profitMargin = totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(2) : 0;

  // Profit by branch
  const branches = [...new Set(transactions.map((tx) => tx.branch.name))];
  const profitByBranch = branches.map((branch) => {
    const branchTxs = transactions.filter((tx) => tx.branch.name === branch);
    const revenue = branchTxs.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
    const expense = branchTxs.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0);
    const profit = revenue - expense;
    const margin = revenue > 0 ? ((profit / revenue) * 100).toFixed(2) : 0;
    return { branch, revenue, expense, profit, margin: `${margin}%` };
  });

  // Profit by category (for income categories)
  const revenueCategories = [...new Set(revenueData.map((tx) => tx.category.name))];
  const profitByCategory = revenueCategories.map((category) => {
    const categoryRevenue = revenueData
      .filter((tx) => tx.category.name === category)
      .reduce((sum, tx) => sum + tx.amount, 0);
    // For simplicity, we'll calculate profit as revenue minus proportional expenses
    const proportionalExpenses = totalExpenses * (categoryRevenue / totalRevenue);
    const profit = categoryRevenue - proportionalExpenses;
    return { category, revenue: categoryRevenue, profit: profit.toFixed(2) };
  });

  return {
    context: `${context}Profit & Loss Summary:
      Total Revenue: ${totalRevenue}
      Total Expenses: ${totalExpenses}
      Net Profit: ${netProfit}
      Profit Margin: ${profitMargin}%
      Profit by Branch: ${JSON.stringify(profitByBranch)}
      Profit by Category: ${JSON.stringify(profitByCategory)}`
  };
}

function prepareListBranchesData(transactions: Transaction[], context: string) {
  const branches = [...new Set(transactions.map((tx) => tx.branch.name))];
  const branchDetails = branches.map((branch) => {
    const branchTxs = transactions.filter((tx) => tx.branch.name === branch);
    const revenue = branchTxs.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
    const expense = branchTxs.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0);
    return { name: branch, revenue, expense, profit: revenue - expense, transactions: branchTxs.length };
  });

  return {
    context: `${context}Branch List:
      Total Branches: ${branches.length}
      List Branches: ${branches}
      Branch Details: ${JSON.stringify(branchDetails)}`
  };
}

function prepareListCategoriesData(transactions: Transaction[], context: string) {
  const categories = [...new Set(transactions.map((tx) => tx.category.name))];
  const categoryDetails = categories.map((category) => {
    const categoryTxs = transactions.filter((tx) => tx.category.name === category);
    const total = categoryTxs.reduce((sum, tx) => sum + tx.amount, 0);
    const avgAmount = total / categoryTxs.length;
    return {
      name: category,
      total,
      count: categoryTxs.length,
      avgAmount: avgAmount.toFixed(2),
      type: categoryTxs[0]?.type || 'mixed'
    };
  });

  return {
    context: `${context}Category List:
      Total Categories: ${categories.length}
      Category Details: ${JSON.stringify(categoryDetails)}`
  };
}

function prepareListTransactionsData(transactions: Transaction[], context: string) {
  const limitedTransactions = transactions.slice(0, 5000).map((tx) => ({
    id: tx.record.id,
    name: tx.record.name,
    category: tx.category,
    amount: tx.amount,
    date: tx.date,
    type: tx.type,
    branch: tx.branch.name
  }));

  return {
    context: `${context}Transaction List:
      Total Transactions: ${transactions.length}
      ${limitedTransactions.length > 0 ? `Sample Transactions: ${JSON.stringify(limitedTransactions)}` : 'No transactions found'}`
  };
}

function prepareListRevenueData(transactions: Transaction[], context: string) {
  const revenueData = transactions.filter((tx) => tx.type === 'income');
  const totalRevenue = revenueData.reduce((sum, tx) => sum + tx.amount, 0);
  const byCategory = groupByCategory(revenueData);
  const byBranch = groupByBranch(revenueData);

  return {
    context: `${context}Revenue List:
      Total Revenue: ${totalRevenue}
      Revenue Count: ${revenueData.length}
      By Category: ${JSON.stringify(byCategory)}
      By Branch: ${JSON.stringify(byBranch)}`
  };
}

function prepareListExpensesData(transactions: Transaction[], context: string) {
  const expenseData = transactions.filter((tx) => tx.type === 'expense');
  const totalExpenses = expenseData.reduce((sum, tx) => sum + tx.amount, 0);
  const byCategory = groupByCategory(expenseData);
  const byBranch = groupByBranch(expenseData);

  return {
    context: `${context}Expense List:
      Total Expenses: ${totalExpenses}
      Expense Count: ${expenseData.length}
      By Category: ${JSON.stringify(byCategory)}
      By Branch: ${JSON.stringify(byBranch)}`
  };
}

function prepareListRevenueTransactionsData(transactions: Transaction[], context: string) {
  const revenueTransactions = transactions.filter((tx) => tx.type === 'income');
  const totalRevenue = revenueTransactions.reduce((sum, tx) => sum + tx.amount, 0);
  const limitedTransactions = revenueTransactions.slice(0, 1000).map((tx) => ({
    id: tx.record.id,
    name: tx.record.name,
    category: tx.category.name,
    amount: tx.amount,
    date: tx.date,
    branch: tx.branch.name
  }));
  const byBranch = groupByBranch(revenueTransactions);

  return {
    context: `${context}Revenue Transactions:
      Total Revenue: ${totalRevenue}
      Revenue Transaction Count: ${revenueTransactions.length}
      Revenue Transactions: ${JSON.stringify(limitedTransactions)}
      By Branch: ${JSON.stringify(byBranch)}`
  };
}

function prepareListExpenseTransactionsData(transactions: Transaction[], context: string) {
  const expenseTransactions = transactions.filter((tx) => tx.type === 'expense');
  const totalExpenses = expenseTransactions.reduce((sum, tx) => sum + tx.amount, 0);
  const limitedTransactions = expenseTransactions.slice(0, 1000).map((tx) => ({
    id: tx.record.id,
    name: tx.record.name,
    category: tx.category.name,
    amount: tx.amount,
    date: tx.date,
    branch: tx.branch.name
  }));
  const byBranch = groupByBranch(expenseTransactions);

  return {
    context: `${context}Expense Transactions:
      Total Expenses: ${totalExpenses}
      Expense Transaction Count: ${expenseTransactions.length}
      Expense Transactions: ${JSON.stringify(limitedTransactions)}
      By Branch: ${JSON.stringify(byBranch)}`
  };
}

function prepareListProfitTransactionsData(transactions: Transaction[], context: string) {
  const revenueTransactions = transactions.filter((tx) => tx.type === 'income');
  const expenseTransactions = transactions.filter((tx) => tx.type === 'expense');
  const totalRevenue = revenueTransactions.reduce((sum, tx) => sum + tx.amount, 0);
  const totalExpenses = expenseTransactions.reduce((sum, tx) => sum + tx.amount, 0);
  const netProfit = totalRevenue - totalExpenses;

  const allTransactions = [...revenueTransactions, ...expenseTransactions]
    .slice(0, 1000)
    .map<Transaction>((tx) => ({
      id: tx.record.id,
      record: {
        id: tx.record.id,
        name: tx.record.name
      },
      category: {
        id: tx.category.id,
        name: tx.category.name
      },
      amount: tx.amount,
      date: tx.date,
      type: tx.type,
      branch: {
        id: tx.branch.id,
        name: tx.branch.name
      }
    }));

  const totalRevenueByBranch = groupByBranch(revenueTransactions);
  const totalExpenseByBranch = groupByBranch(expenseTransactions);
  const revenuesByBranch = revenueTransactions.reduce((acc: Record<string, any>, tx) => {
    const branchName = tx.branch.name;
    const branchId = tx.branch.id;

    if (!acc[branchName]) {
      const txs = revenueTransactions.filter((v) => v.branch.id === branchId);
      acc[branchName] = txs;
    }

    return acc;
  }, {});

  const expensesByBranch = expenseTransactions.reduce((acc: Record<string, any>, tx) => {
    const branchName = tx.branch.name;
    const branchId = tx.branch.id;

    if (!acc[branchName]) {
      const txs = revenueTransactions.filter((v) => v.branch.id === branchId);
      acc[branchName] = txs;
    }

    return acc;
  }, {});

  return {
    context: `${context}Profit-Related Transactions:
      Total Revenue: ${totalRevenue}
      Total Expenses: ${totalExpenses}
      Net Profit: ${netProfit}
      All Transactions: ${JSON.stringify(allTransactions)}
      Total Revenue By Branch: ${JSON.stringify(totalRevenueByBranch)}
      Total Expense By Branch: ${JSON.stringify(totalExpenseByBranch)}
      List Revenues by Branch: ${JSON.stringify(revenuesByBranch)}
      List Expenses by Branch: ${JSON.stringify(expensesByBranch)}`
  };
}

function prepareAnalyzeRevenueData(transactions: Transaction[], context: string) {
  const revenueData = transactions.filter((tx) => tx.type === 'income');
  const totalRevenue = revenueData.reduce((sum, tx) => sum + tx.amount, 0);
  const avgRevenue = totalRevenue / revenueData.length;
  const maxRevenue = Math.max(...revenueData.map((tx) => tx.amount));
  const minRevenue = Math.min(...revenueData.map((tx) => tx.amount));
  const byCategory = groupByCategory(revenueData);
  const byBranch = groupByBranch(revenueData);

  return {
    context: `${context}Revenue Analysis:
      Total Revenue: ${totalRevenue}
      Average Revenue: ${avgRevenue.toFixed(2)}
      Highest Revenue: ${maxRevenue}
      Lowest Revenue: ${minRevenue}
      Revenue Sources: ${revenueData.length}
      By Category: ${JSON.stringify(byCategory)}
      By Branch: ${JSON.stringify(byBranch)}`
  };
}

function prepareAnalyzeExpensesData(transactions: Transaction[], context: string) {
  const expenseData = transactions.filter((tx) => tx.type === 'expense');
  const totalExpenses = expenseData.reduce((sum, tx) => sum + tx.amount, 0);
  const avgExpense = totalExpenses / expenseData.length;
  const maxExpense = Math.max(...expenseData.map((tx) => tx.amount));
  const minExpense = Math.min(...expenseData.map((tx) => tx.amount));
  const byCategory = groupByCategory(expenseData);
  const byBranch = groupByBranch(expenseData);

  return {
    context: `${context}Expense Analysis:
      Total Expenses: ${totalExpenses}
      Average Expense: ${avgExpense.toFixed(2)}
      Highest Expense: ${maxExpense}
      Lowest Expense: ${minExpense}
      Expense Count: ${expenseData.length}
      By Category: ${JSON.stringify(byCategory)}
      By Branch: ${JSON.stringify(byBranch)}`
  };
}

function prepareAnalyzeProfitData(transactions: Transaction[], context: string) {
  const revenueData = transactions.filter((tx) => tx.type === 'income');
  const expenseData = transactions.filter((tx) => tx.type === 'expense');
  const totalRevenue = revenueData.reduce((sum, tx) => sum + tx.amount, 0);
  const totalExpenses = expenseData.reduce((sum, tx) => sum + tx.amount, 0);
  const netProfit = totalRevenue - totalExpenses;
  const profitMargin = totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(2) : 0;

  // Top profitable categories
  const revenueByCategory = groupByCategory(revenueData);
  const expenseByCategory = groupByCategory(expenseData);

  return {
    context: `${context}Profit Analysis:
      Total Revenue: ${totalRevenue}
      Total Expenses: ${totalExpenses}
      Net Profit: ${netProfit}
      Profit Margin: ${profitMargin}%
      Revenue by Category: ${JSON.stringify(revenueByCategory)}
      Expense by Category: ${JSON.stringify(expenseByCategory)}`
  };
}

function prepareCompareBranchesData(transactions: Transaction[], context: string) {
  const branches = [...new Set(transactions.map((tx) => tx.branch.name))];
  const branchComparison = branches
    .map((branch) => {
      const branchTxs = transactions.filter((tx) => tx.branch.name === branch);
      const revenue = branchTxs.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
      const expense = branchTxs.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0);
      const profit = revenue - expense;
      const margin = revenue > 0 ? ((profit / revenue) * 100).toFixed(2) : 0;
      return { branch, revenue, expense, profit, margin: `${margin}%`, transactions: branchTxs.length };
    })
    .sort((a, b) => b.profit - a.profit);

  return {
    context: `${context}Branch Comparison:
      ${JSON.stringify(branchComparison)}`
  };
}

function prepareCompareCategoriesData(transactions: Transaction[], context: string) {
  const categories = [...new Set(transactions.map((tx) => tx.category.name))];
  const categoryComparison = categories
    .map((category) => {
      const categoryTxs = transactions.filter((tx) => tx.category.name === category);
      const total = categoryTxs.reduce((sum, tx) => sum + tx.amount, 0);
      const avgAmount = total / categoryTxs.length;
      const type = categoryTxs[0]?.type || 'mixed';
      return { category, total, count: categoryTxs.length, avgAmount: avgAmount.toFixed(2), type };
    })
    .sort((a, b) => b.total - a.total);

  return {
    context: `${context}Category Comparison:
      ${JSON.stringify(categoryComparison)}`
  };
}

function prepareCompareRevenueData(transactions: Transaction[], context: string) {
  const revenueData = transactions.filter((tx) => tx.type === 'income');
  const revenueByBranch = groupByBranch(revenueData);
  const revenueByCategory = groupByCategory(revenueData);

  return {
    context: `${context}Revenue Comparison:
      By Branch: ${JSON.stringify(revenueByBranch)}
      By Category: ${JSON.stringify(revenueByCategory)}`
  };
}

function prepareCompareExpensesData(transactions: Transaction[], context: string) {
  const expenseData = transactions.filter((tx) => tx.type === 'expense');
  const expenseByBranch = groupByBranch(expenseData);
  const expenseByCategory = groupByCategory(expenseData);

  return {
    context: `${context}Expense Comparison:
      By Branch: ${JSON.stringify(expenseByBranch)}
      By Category: ${JSON.stringify(expenseByCategory)}`
  };
}

function prepareTrendRevenueData(transactions: Transaction[], context: string) {
  const revenueData = transactions.filter((tx) => tx.type === 'income');
  const monthlyRevenue = revenueData.reduce((acc: Record<string, any>, tx) => {
    const month = new Date(tx.date).toISOString().slice(0, 7);
    acc[month] = (acc[month] || 0) + tx.amount;
    return acc;
  }, {});

  return {
    context: `${context}Revenue Trend:
      Monthly Revenue: ${JSON.stringify(monthlyRevenue)}`
  };
}

function prepareTrendExpensesData(transactions: Transaction[], context: string) {
  const expenseData = transactions.filter((tx) => tx.type === 'expense');
  const monthlyExpenses = expenseData.reduce((acc: Record<string, any>, tx) => {
    const month = new Date(tx.date).toISOString().slice(0, 7);
    acc[month] = (acc[month] || 0) + tx.amount;
    return acc;
  }, {});

  return {
    context: `${context}Expense Trend:
      Monthly Expenses: ${JSON.stringify(monthlyExpenses)}`
  };
}

function prepareTrendProfitData(transactions: Transaction[], context: string) {
  const monthlyData = transactions.reduce((acc: Record<string, any>, tx) => {
    const month = new Date(tx.date).toISOString().slice(0, 7);
    if (!acc[month]) acc[month] = { revenue: 0, expense: 0 };
    acc[month][tx.type === 'income' ? 'revenue' : 'expense'] += tx.amount;
    return acc;
  }, {});

  // Calculate profit for each month
  const monthlyProfit = Object.entries(monthlyData).reduce((acc: Record<string, any>, [month, data]) => {
    acc[month] = data.revenue - data.expense;
    return acc;
  }, {});

  return {
    context: `${context}Profit Trend:
      Monthly Profit: ${JSON.stringify(monthlyProfit)}`
  };
}

async function parseQuestionToJson(q: string): Promise<ParsedQuestion> {
  const instructions = `
    Please analyze this sentence, what language that been used, and transform it into
    proper English language

    Sentence:
    ${q}

    Note:
     - Please analyze if the question is related to profit & loss question, if its not set the is_related_to_profit_&_loss to false
     - Please transform the question if its related to profit & loss data atleast match with this list
        list_revenue_transactions
        list_expense_transactions
        list_profit_transactions
        list_branches
        list_categories
        list_transactions
        list_revenue
        list_expenses
        list_general
     
    Return in JSON Format with value of
    {"lang": <detected_language>, "message": <transformed_message_in_english>, "is_related": <is_related_to_profit_&_loss>}
  `;

  const response = await openAIClient.chat.completions.create({
    model: 'gpt-4o-mini',
    response_format: {
      type: 'json_object'
    },
    messages: [
      { role: 'system', content: 'You are an expert linguist in any languages' },
      { role: 'user', content: instructions }
    ]
  });

  return JSON.parse(response.choices[0].message.content as string);
}

async function askQuestion(question: string, res?: Response) {
  const parsedData = useValidator<InputSchema>({
    schema: inputSchema,
    data: { question }
  });

  // Parse question
  const parsedQuestion = await parseQuestionToJson(parsedData.question);
  let context: string = '';

  if (parsedQuestion.is_related) {
    let allTransactions: Transaction[] = [];

    const redisKey = 'data-train-ai-transactions';
    const cachedData = await useRedisClient.getData(redisKey);
    if (cachedData) {
      allTransactions = JSON.parse(cachedData) as Transaction[];
    } else {
      const esbTransactions = await esbTransactionRepository.find({
        relations: {
          branch: true,
          esb_record: {
            financial_category: true
          }
        },
        where: {
          branch: {
            deleted_at: IsNull()
          }
        },
        order: { date: 'DESC' }
      });

      const transactions = await financialTransactionRepository.find({
        relations: {
          branch: true,
          financial_record: {
            financial_category: true
          }
        },
        where: {
          branch: {
            deleted_at: IsNull()
          }
        },
        order: { date: 'DESC' }
      });

      const mappedESBTransactions = esbTransactions.map<Transaction>((tx) => ({
        record: {
          id: tx.esb_record.id,
          name: tx.esb_record.name
        },
        category: {
          id: tx.esb_record.financial_category.id,
          name: tx.esb_record.financial_category.name
        },
        branch: {
          id: tx.branch?.id,
          name: tx.branch?.name
        },
        amount: Number(tx.amount),
        date: tx.date,
        type: tx.type
      }));

      const mappedTransactions = transactions.map<Transaction>((tx) => ({
        record: {
          id: tx.financial_record.id,
          name: tx.financial_record.name
        },
        category: {
          id: tx.financial_record.financial_category.id,
          name: tx.financial_record.financial_category.name
        },
        branch: {
          id: tx.branch?.id,
          name: tx.branch?.name
        },
        amount: Number(tx.amount),
        date: tx.date,
        type: tx.type
      }));

      allTransactions = [...mappedESBTransactions, ...mappedTransactions];
      await useRedisClient.setData(redisKey, JSON.stringify(allTransactions), 30);
    }

    // Analyze query and prepare appropriate data
    const queryAnalysis = analyzeQuery(parsedQuestion.message);

    const processedData = prepareDataForQuery(allTransactions, queryAnalysis);
    context = processedData.context;
  }

  const currDate = useDayjs.utc().local().format('YYYY-MM-DD');

  const instructions = `
    You are a BI assistant for OURS company (Bali, Indonesia). Date: ${currDate}

    ${parsedQuestion.is_related ? context : ''}

    Note:
     - The amount of each transaction is in Rupiah(IDR)
     - Format the response in Markdown
     - Please answer with following language of ${parsedQuestion.lang} but dont translate the transaction, only the prolog
     - Please look at the id of record, branch, category. Dont make any mistakes and be consistent of the numbers
     - Please answer the information requested by the user, and do not mix it with other information.

    Answer the user's question with specific data, insights, and business-friendly language.`;

  const response = await openAIClient.chat.completions.create({
    model: 'gpt-4.1-nano',
    messages: [
      { role: 'system', content: instructions },
      { role: 'user', content: parsedQuestion.message }
    ]
  });

  const message = response.choices[0].message.content;

  if (!message) {
    throw new ResponseError(500, 'Cannot get model response');
  }

  const chats: Partial<AiChat>[] = [
    {
      message: question,
      type: 'user',
      user: res?.locals.session
    },
    {
      message: message,
      type: 'assistant',
      user: res?.locals.session
    }
  ];

  aiChatRepository.insert(chats);

  return message;
}

async function getChats(req: Request, res: Response) {
  const { page, limit, offset } = buildPaginationParams(req);
  const { session } = res.locals;

  const [chats, count] = await aiChatRepository
    .createQueryBuilder('ai_chat')
    .orderBy('ai_chat.id', 'DESC')
    .where('ai_chat.user_id = :user_id', { user_id: session.id })
    .limit(limit)
    .offset(offset)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: chats.map((v) => ({
      id: v.id,
      content: v.message,
      created_at: v.created_at,
      type: v.type
    }))
  };

  return data;
}

export default {
  askQuestion,
  getChats
};
