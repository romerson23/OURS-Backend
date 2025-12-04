import dataSource from '@src/db/data-source';
import { Weather } from '@src/db/entities/weather.entity';

const weatherRepository = dataSource.getRepository(Weather).extend({});

export default weatherRepository;
