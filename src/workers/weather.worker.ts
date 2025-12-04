import env from '@config/index';
import dataSource from '@src/db/data-source';
import type { Branch } from '@src/db/entities/branch.entity';
import { Weather } from '@src/db/entities/weather.entity';
import type { WeatherApiResponse } from '@src/types/weather';
import { useDayjs } from '@src/utils/dayjs';
import { omit } from '@src/utils/helpers';
import logger from '@src/utils/logger';
import { redisOptions } from '@src/utils/redis';
import { doRequest } from '@src/utils/request';
import { Worker } from 'bullmq';
import Redis from 'ioredis';

const redisClient = new Redis(omit(redisOptions, ['enableOfflineQueue']));
const weatherRepository = dataSource.getRepository(Weather);

const worker = new Worker('weather', async () => {}, {
  connection: redisClient,
  autorun: false
});

worker.on('active', async (job) => {
  try {
    logger.info({ message: `[Weather]Job ${job.id} is active running` });

    const branch: Branch = job.data;
    const previousDate = useDayjs.utc().local().subtract(1, 'day').format('YYYY-MM-DD');

    const existingWeather = await weatherRepository.find({
      where: {
        branch: {
          id: branch.id
        },
        date: useDayjs(previousDate).toDate()
      }
    });

    if (existingWeather.length > 0) {
      logger.info({ message: `Weather data already stored with branch id ${branch.id} on ${previousDate}` });
      return;
    }

    const result = await doRequest<WeatherApiResponse>({
      url: env.WEATHERAPI_URL,
      query: {
        key: env.WEATHERAPI_KEY,
        q: branch.latitude.toString().concat(',', branch.longitude.toString()),
        dt: previousDate
      },
      method: 'GET'
    });

    const prevWeather = result.forecast.forecastday[0];

    const newWeather = new Weather();
    newWeather.date = useDayjs(previousDate).toDate();
    newWeather.description = prevWeather.day.condition.text;
    newWeather.mintemp_c = prevWeather.day.mintemp_c;
    newWeather.maxtemp_c = prevWeather.day.maxtemp_c;
    newWeather.avgtemp_c = prevWeather.day.avgtemp_c;
    newWeather.branch = branch;
    newWeather.tz_id = result.location.tz_id;

    await weatherRepository.save(newWeather);
  } catch (error) {
    logger.fatal(error);
  }
});

worker.on('completed', (job) => {
  logger.info({ message: `[Weather]Job ${job.id} is completed` });
});

worker.on('error', (err) => {
  logger.error(err);
});

export default worker;
