import 'reflect-metadata';
import app from '@src/app';
import dataSource from '@src/db/data-source';
import env from '@config/index';
import logger from '@src/utils/logger';
import { redisClient } from '@src/utils/redis';
import schedules from '@src/schedules';
import type { Server } from 'http';

let server: Server;

(async () => {
  try {
    await dataSource.initialize();

    logger.info('Data source has been initialized');
    logger.info(`Environment: ${env.NODE_ENV}`);

    /* Run schedules */
    schedules.run();

    server = app.listen(env.APP_PORT, () => {
      logger.info(`App is running on port ${env.APP_PORT}`);
    });
  } catch (err: any) {
    logger.error(err);
    process.kill(process.pid, 'SIGINT');
  }
})();

async function gracefulShutdown(signal: NodeJS.Signals) {
  logger.info(`Received ${signal}, closing server...`);
  server.close(async () => {
    redisClient.disconnect();

    logger.info('HTTP server closed');
    process.exit(0);
  });
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
