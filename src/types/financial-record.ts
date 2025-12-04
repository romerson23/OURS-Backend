import type { AbbreviationDayOfWeek } from '@src/types/index';

export const RepeatTypeOptions = [
  'no-repeat',
  'daily',
  'weekly-on-monday',
  'every-weekday',
  'custom'
] as const;

export type RepeatType = (typeof RepeatTypeOptions)[number];

export type CustomRange = {
  interval: number;
  frequency:
    | { type: 'day' }
    | { type: 'week'; days_of_week: AbbreviationDayOfWeek[] }
    | { type: 'month'; monthly_on_day: number }
    | { type: 'year' };
  end:
    | { type: 'never' }
    | { type: 'on-date'; on_date: string }
    | { type: 'after-occurrences'; after_occurrences: number };
};

export type TFinancialRecord = {
  name: string;
  repeat_type: RepeatType;
  initial_amount: number;
  is_child: boolean;
  children: TFinancialRecord[];
  parent?: TFinancialRecord;
  custom_range?: CustomRange;
  is_split?: boolean;
};
