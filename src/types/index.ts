export const daysOfWeekMap = {
  MO: 'Monday',
  TU: 'Tuesday',
  WE: 'Wednesday',
  TH: 'Thursday',
  FR: 'Friday',
  SA: 'Saturday',
  SU: 'Sunday'
} as const;

export const abbreviationDaysOfWeek = Object.keys(daysOfWeekMap) as (keyof typeof daysOfWeekMap)[];

export type AbbreviationDayOfWeek = keyof typeof daysOfWeekMap;

export const daysOfWeek = Object.values(daysOfWeekMap) as (typeof daysOfWeekMap)[AbbreviationDayOfWeek][];

export type DayOfWeek = (typeof daysOfWeekMap)[AbbreviationDayOfWeek];
