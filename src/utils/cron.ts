import { CronJob } from 'cron';

export function isValidCronTime(expression: string) {
  try {
    new CronJob(expression, () => void 0);
    return true;
  } catch (e) {
    return false;
  }
}
