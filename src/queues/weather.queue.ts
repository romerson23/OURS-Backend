import { redisClient } from '@src/utils/redis';
import { Queue } from 'bullmq';

export const weatherQueue = new Queue('weather', {
  connection: redisClient
});
