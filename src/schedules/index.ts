import { CronJob } from 'cron';
import logger from '@src/utils/logger';
import { isValidCronTime } from '@src/utils/cron';
import { createScheduledExpense } from '@src/jobs/expense.jobs';
import { sendReport } from '@src/jobs/report.jobs';
import { syncWithESB } from '@src/jobs/esb.jobs';
import { syncWeather } from '@src/jobs/weather.jobs';

type ScheduleType =
  | 'dailyAtSevenAM'
  | 'weeklyOnMonday'
  | 'everyWeekDay'
  | 'dailyAtNineAM'
  | 'everyThirtyMinute'
  | 'everyTwoHourBeforeSixAM';

type Schedule = {
  [key in ScheduleType]: {
    cronExpression: string;
    action: () => Promise<void>;
  };
};

const scheduleList: Schedule = {
  everyThirtyMinute: {
    cronExpression: '*/30 * * * *', // every 30th minute
    action: async () => {
      await Promise.all([syncWithESB()]);
    }
  },
  dailyAtSevenAM: {
    cronExpression: '0 7 * * *', // every day at 07.00 AM
    action: async () => {
      await Promise.all([createScheduledExpense('daily')]);
    }
  },
  weeklyOnMonday: {
    cronExpression: '0 7 * * 1', // every monday at 07.00 AM
    action: async () => {
      await Promise.all([createScheduledExpense('weekly-on-monday')]);
    }
  },
  everyWeekDay: {
    cronExpression: '0 7 * * 1-5', // every weekday (mon-fri) at 07.00 AM
    action: async () => {
      await Promise.all([createScheduledExpense('every-weekday')]);
    }
  },
  dailyAtNineAM: {
    cronExpression: '0 9 * * *', // every day at 09.00 AM
    action: async () => {
      Promise.all([sendReport()]);
    }
  },
  everyTwoHourBeforeSixAM: {
    cronExpression: '0 0,2,4 * * *', // every 2 hour after midnight before 06.00 AM
    action: async () => {
      Promise.all([syncWeather()]);
    }
  }
};

const runJob = (expression: string, callback: () => Promise<void>) => {
  if (!isValidCronTime(expression)) return;
  const job = CronJob.from({
    cronTime: expression,
    onTick: () => callback(),
    start: false,
    timeZone: 'Asia/Jakarta'
  });

  job.start();
};

function run() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    for (const [_, value] of Object.entries(scheduleList)) {
      runJob(value.cronExpression, value.action);
    }
  } catch (error: any) {
    logger.error(error);
  }
}

export default { run };
