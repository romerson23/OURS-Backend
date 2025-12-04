import logger from './logger';

// Retry function with exponential backoff
export async function retryRequest(requestFn: () => Promise<any>, maxRetries = 3, baseDelay = 1000) {
  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await requestFn();
    } catch (error: any) {
      if (i === maxRetries) {
        throw error;
      }

      const delay = baseDelay * Math.pow(2, i) + Math.random() * 1000; // Add jitter
      logger.info(`Retry ${i + 1}/${maxRetries} after ${Math.round(delay)}ms delay`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

// Process requests in batches
export async function processBatchedRequests(
  requestFunctions: (() => Promise<any>)[],
  batchSize = 10,
  delayMs = 500
) {
  const results = [];
  const totalBatches = Math.ceil(requestFunctions.length / batchSize);

  for (let i = 0; i < requestFunctions.length; i += batchSize) {
    const currentBatch = Math.floor(i / batchSize) + 1;
    logger.info(
      `Processing batch ${currentBatch}/${totalBatches} (${Math.min(batchSize, requestFunctions.length - i)} requests)`
    );

    const batch = requestFunctions.slice(i, i + batchSize);

    // Execute batch with retry logic
    const batchResults = await Promise.allSettled(batch.map((requestFn) => retryRequest(requestFn, 2, 1000)));

    results.push(...batchResults);

    // Log batch results
    const successful = batchResults.filter((r) => r.status === 'fulfilled').length;
    const failed = batchResults.filter((r) => r.status === 'rejected').length;
    logger.info(`Batch ${currentBatch} completed: ${successful} successful, ${failed} failed`);

    // Add delay between batches (except for the last batch)
    if (i + batchSize < requestFunctions.length) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return results;
}
