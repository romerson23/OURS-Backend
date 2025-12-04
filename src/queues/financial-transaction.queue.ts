import { redisClient } from '@src/utils/redis';
import { Queue } from 'bullmq';
import { rrulestr } from 'rrule';

export const financialTransactionQueue = new Queue('financial-transaction', {
  connection: redisClient,
  settings: {
    repeatStrategy: (millis, opts) => {
      const currentDate =
        opts.startDate && new Date(opts.startDate) > new Date(millis)
          ? new Date(opts.startDate)
          : new Date(millis);
      const rrule = rrulestr(opts.pattern as string);
      if (rrule.origOptions.count && !rrule.origOptions.dtstart) {
        throw new Error('DTSTART must be defined to use COUNT with rrule');
      }

      const next_occurrence = rrule.after(currentDate, false);
      return next_occurrence?.getTime();
    }
  }
});
