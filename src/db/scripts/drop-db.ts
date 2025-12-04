import { dropDatabase } from 'typeorm-extension';
import dataSource from '../data-source';

(async () => {
  await dropDatabase({
    options: dataSource.options,
    initialDatabase: 'app_db',
    ifExist: true
  });

  console.log('DATABASE DROPPED SUCCESSFULLY');

  process.exit(0);
})();
