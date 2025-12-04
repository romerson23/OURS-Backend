import type { CategoryType } from './financial-category';

export type TFinancialTransaction = {
  amount: number;
  type: CategoryType;
  date: Date;
};
