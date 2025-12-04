import dataSource from '@src/db/data-source';
import { FinancialTransaction } from '@src/db/entities/financial_transaction.entity';
import ResponseError from '@src/error';

const financialTransactionRepository = dataSource.getRepository(FinancialTransaction).extend({
  async getExpense(id: number) {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Expense is not found');
    const expense = await this.findOne({
      relations: {
        financial_record: {
          financial_category: true
        },
        branch: true
      },
      where: {
        id,
        type: 'expense'
      }
    });

    if (!expense) throw new ResponseError(404, 'Expense is not found');

    return expense;
  },
  async getRevenue(id: any) {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Revenue is not found');
    const revenue = await this.findOne({
      relations: {
        financial_record: {
          financial_category: true
        },
        branch: true
      },
      where: {
        id,
        type: 'income'
      }
    });

    if (!revenue) throw new ResponseError(404, 'Revenue is not found');

    return revenue;
  }
});

export default financialTransactionRepository;
