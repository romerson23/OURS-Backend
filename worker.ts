import 'reflect-metadata';
import workers from '@src/workers';
import logger from '@src/utils/logger';
import dataSource from '@src/db/data-source';
import { redisClient } from '@src/utils/redis';
import env from './config';

(async () => {
  try {
    logger.info('Starting worker.....');

    await dataSource.initialize();
    logger.info('Data source initialized in worker');
    logger.info(`Environment: ${env.NODE_ENV}`);

    /* Run workers */
    workers.run();

    logger.info('Worker started');
  } catch (err: any) {
    logger.error(err);
    process.kill(process.pid, 'SIGINT');
  }
})();

async function gracefulShutdown(signal: NodeJS.Signals) {
  logger.info(`Received ${signal}, closing worker...`);
  logger.info('Worker stopped');

  redisClient.disconnect();

  process.exit(0);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
