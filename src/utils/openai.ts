import OpenAI from 'openai';
import logger from './logger';
import env from '@config/index';

export const openAIClient = new OpenAI({
  apiKey: env.OPENAI_API_KEY,
  timeout: 60000,
  logger: {
    info: (msg) => logger.info(msg),
    debug: (msg) => logger.debug(msg),
    error: (msg) => logger.error(msg),
    warn: (msg) => logger.warn(msg)
  }
});
