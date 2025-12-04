export const FinancialCategoryTypes = ['income', 'expense'] as const;

export type CategoryType = (typeof FinancialCategoryTypes)[number];

export type TFinancialCategory = {
  name: string;
  type: CategoryType;
};
