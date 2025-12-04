import financialTransactionWorker from '@src/workers/financial-transaction.worker';
import pnlWorker from '@src/workers/pnl.worker';
import weatherWorker from '@src/workers/weather.worker';

/**
 * Start all workers
 */
async function run() {
  return new Promise(async (resolve, reject) => {
    try {
      await Promise.all([financialTransactionWorker.run(), pnlWorker.run(), weatherWorker.run()]);
      resolve(true);
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Stopping all workers
 */
async function stop() {
  return new Promise(async (resolve, reject) => {
    try {
      await Promise.all([financialTransactionWorker.close(), pnlWorker.close(), weatherWorker.close()]);
      resolve(true);
    } catch (error) {
      reject(error);
    }
  });
}

export default { run, stop };
