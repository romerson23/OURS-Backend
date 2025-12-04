import { redisClient } from '@src/utils/redis';
import { RateLimiterRedis } from 'rate-limiter-flexible';
import type { IRateLimiterRedisOptions } from 'rate-limiter-flexible';

const options: IRateLimiterRedisOptions = {
  storeClient: redisClient,
  // useRedisPackage: true,
  points: 60, // limit each ip for 60 request per 1 minute
  duration: 60,
  keyPrefix: 'rate-limit'
};

export const rateLimiterRedis = new RateLimiterRedis(options);
