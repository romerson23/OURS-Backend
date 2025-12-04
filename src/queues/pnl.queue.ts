import { redisClient } from '@src/utils/redis';
import { Queue } from 'bullmq';

export const pnlQueue = new Queue('profit-&-loss', {
  connection: redisClient
});
