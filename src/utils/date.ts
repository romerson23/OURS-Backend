import { type CustomRange } from '@src/types/financial-record';
import { useDayjs } from '@src/utils/dayjs';
import { daysOfWeekMap } from '@src/types/index';

export const filterOptions = [
  'today',
  'yesterday',
  'last_week',
  'last_month',
  'current_month',
  'in_90_day',
  'custom'
] as const;

export type DateOptions = (typeof filterOptions)[number];

/**
 * Get date list by filter options
 * @param option - today, last_week, last_month, current_month, in_90_day
 * @returns List of date string in format `YYYY-MM-DD`
 */
export function getDates(type: DateOptions, options?: { startDate: string; endDate: string }) {
  const dates: string[] = [];

  if (type === 'today') {
    dates.push(useDayjs.utc().local().format('YYYY-MM-DD'));
  }

  if (type === 'yesterday') {
    dates.push(useDayjs.utc().local().subtract(1, 'days').format('YYYY-MM-DD'));
  }

  if (type === 'last_week') {
    for (let i = 6; i >= 0; i--) {
      dates.push(useDayjs.utc().local().subtract(i, 'days').format('YYYY-MM-DD'));
    }
  }

  if (type === 'current_month') {
    const date = useDayjs.utc().local().date(1).toDate();
    const month = useDayjs.utc().local().month();
    while (date.getMonth() === month) {
      dates.push(useDayjs(date).format('YYYY-MM-DD'));
      date.setDate(date.getDate() + 1);
    }
  }

  if (type === 'last_month') {
    const lastDateOfLastMonth = useDayjs.utc().local().date(0).toDate();
    const lastMonth = useDayjs(lastDateOfLastMonth).month();
    const firstDateLastMonth = useDayjs(lastDateOfLastMonth).date(1).toDate();
    while (firstDateLastMonth.getMonth() === lastMonth) {
      dates.push(useDayjs(firstDateLastMonth).format('YYYY-MM-DD'));
      firstDateLastMonth.setDate(firstDateLastMonth.getDate() + 1);
    }
  }

  if (type === 'in_90_day') {
    for (let i = 89; i >= 0; i--) {
      dates.push(useDayjs.utc().local().subtract(i, 'days').format('YYYY-MM-DD'));
    }
  }

  if (type === 'custom') {
    if (
      useDayjs(options?.endDate).isSame(useDayjs(options?.startDate)) ||
      useDayjs(options?.endDate).isBefore(useDayjs(options?.startDate))
    ) {
      dates.push(useDayjs(options?.startDate).format('YYYY-MM-DD'));
    } else {
      const startDateValue = useDayjs(options?.startDate).toDate();
      const diffDateLength =
        useDayjs(options?.endDate).diff(useDayjs(options?.startDate), 'day') +
        (useDayjs(options?.endDate).isAfter(useDayjs(options?.startDate)) ? 1 : 0);

      for (let i = 0; i < diffDateLength; i++) {
        dates.push(useDayjs(startDateValue).add(i, 'day').format('YYYY-MM-DD'));
      }
    }
  }

  return dates;
}

/**
 * Check date validation
 * @param date - value to check
 * @returns `true`/`false`
 */
export function isValidDate(date: any) {
  return useDayjs(date, 'YYYY-MM-DD', true).isValid();
}

/**
 * Parse custom payload to human text
 * @param payload - CustomRange
 * @returns string
 */
export function generateHumanText(payload: CustomRange) {
  if (!payload) return '';
  let text = 'Every ';

  // Frequency and Interval
  if (payload.interval > 1) {
    text += `${payload.interval} ${payload.frequency.type}s`; // For intervals > 1
  } else {
    text += `${payload.frequency.type}`; // Default to singular when interval is 1
  }

  // Handle frequency-specific cases
  if (payload.frequency.type === 'week' && payload.frequency.days_of_week) {
    const daysText = payload.frequency.days_of_week.map((day) => daysOfWeekMap[day]).join(', ');
    text += ` on ${daysText}`; // Weekly recurrence on specific days
  }

  if (payload.frequency.type === 'month' && payload.frequency.monthly_on_day) {
    text += ` on ${payload.frequency.monthly_on_day}th`; // Monthly on specific day
  }

  // End condition handling
  if (payload.end.type === 'after-occurrences') {
    text += ` for ${payload.end.after_occurrences} times`;
  } else if (payload.end.type === 'on-date') {
    text += ` until ${payload.end.on_date}`;
  }

  // Optional: Add starting information
  // text += ' starting next Monday';

  return text;
}
