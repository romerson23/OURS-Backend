import { config } from 'dotenv';
import * as path from 'path';

const dotenv = config({ path: path.resolve('config/.env') });

type AppEnv = {
  /* Node Env */
  NODE_ENV: string;

  /* App Env Variables */
  APP_HOST: string;
  APP_PORT: number;

  /* JWT Secret */
  JWT_SECRET: string;

  /* DB Env Variables */
  DB_HOST: string;
  DB_PORT: number;
  DB_USERNAME: string;
  DB_PASSWORD: string;
  DB_NAME: string;

  /* Redis Env */
  REDIS_HOST: string;
  REDIS_PORT: number;
  REDIS_USERNAME: string;
  REDIS_PASSWORD: string;

  /* Mailer */
  MAILER_HOST: string;
  MAILER_PORT: number;
  MAILER_USER: string;
  MAILER_PASSWORD: string;

  /* Wesbite */
  WEBSITE_URL: string;

  /* ESB Credentials */
  ESB_USERNAME1: string;
  ESB_PASSWORD1: string;
  ESB_TOKEN1: string;

  ESB_USERNAME2: string;
  ESB_PASSWORD2: string;
  ESB_TOKEN2: string;

  ESB_USERNAME3: string;
  ESB_PASSWORD3: string;
  ESB_TOKEN3: string;

  ESB_USERNAME4: string;
  ESB_PASSWORD4: string;
  ESB_TOKEN4: string;

  ESB_USERNAME5: string;
  ESB_PASSWORD5: string;
  ESB_TOKEN5: string;

  /* DISCORD WEBHOOK */
  DISCORD_WEBHOOK_URL: string;

  /* OPENAI API KEY */
  OPENAI_API_KEY: string;

  /**WEATHERAPI */
  WEATHERAPI_URL: string;
  WEATHERAPI_KEY: string;
};

const env: AppEnv = {
  DB_HOST: String(dotenv.parsed?.DB_HOST),
  DB_PORT: parseInt(String(dotenv.parsed?.DB_PORT), 10) || 3306,
  DB_USERNAME: String(dotenv.parsed?.DB_USERNAME),
  DB_PASSWORD: String(dotenv.parsed?.DB_PASSWORD),
  DB_NAME: String(dotenv.parsed?.DB_NAME),
  APP_HOST: String(dotenv.parsed?.APP_HOST),
  APP_PORT: parseInt(String(dotenv.parsed?.APP_PORT), 10) || 3300,
  NODE_ENV: String(process.env.NODE_ENV ?? dotenv.parsed?.NODE_ENV ?? 'development'),
  JWT_SECRET: String(dotenv.parsed?.JWT_SECRET),
  REDIS_HOST: String(dotenv.parsed?.REDIS_HOST),
  REDIS_PORT: parseInt(String(dotenv.parsed?.REDIS_PORT), 10) || 6379,
  REDIS_USERNAME: String(dotenv.parsed?.REDIS_USERNAME),
  REDIS_PASSWORD: String(dotenv.parsed?.REDIS_PASSWORD),
  MAILER_HOST: String(dotenv.parsed?.MAILER_HOST),
  MAILER_PORT: parseInt(String(dotenv.parsed?.MAILER_PORT), 10) || 465,
  MAILER_USER: String(dotenv.parsed?.MAILER_USER),
  MAILER_PASSWORD: String(dotenv.parsed?.MAILER_PASSWORD),
  WEBSITE_URL: String(dotenv.parsed?.WEBSITE_URL),
  ESB_USERNAME1: String(dotenv.parsed?.ESB_USERNAME1),
  ESB_PASSWORD1: String(dotenv.parsed?.ESB_PASSWORD1),
  ESB_TOKEN1: String(dotenv.parsed?.ESB_TOKEN1),
  ESB_USERNAME2: String(dotenv.parsed?.ESB_USERNAME2),
  ESB_PASSWORD2: String(dotenv.parsed?.ESB_PASSWORD2),
  ESB_TOKEN2: String(dotenv.parsed?.ESB_TOKEN2),
  ESB_USERNAME3: String(dotenv.parsed?.ESB_USERNAME3),
  ESB_PASSWORD3: String(dotenv.parsed?.ESB_PASSWORD3),
  ESB_TOKEN3: String(dotenv.parsed?.ESB_TOKEN3),
  ESB_USERNAME4: String(dotenv.parsed?.ESB_USERNAME4),
  ESB_PASSWORD4: String(dotenv.parsed?.ESB_PASSWORD4),
  ESB_TOKEN4: String(dotenv.parsed?.ESB_TOKEN4),
  ESB_USERNAME5: String(dotenv.parsed?.ESB_USERNAME5),
  ESB_PASSWORD5: String(dotenv.parsed?.ESB_PASSWORD5),
  ESB_TOKEN5: String(dotenv.parsed?.ESB_TOKEN5),
  DISCORD_WEBHOOK_URL: String(dotenv.parsed?.DISCORD_WEBHOOK_URL),
  OPENAI_API_KEY: String(dotenv.parsed?.OPENAI_API_KEY),
  WEATHERAPI_URL: String(dotenv.parsed?.WEATHERAPI_URL),
  WEATHERAPI_KEY: String(dotenv.parsed?.WEATHERAPI_KEY)
};

export default env;
