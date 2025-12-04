import { createDatabase } from 'typeorm-extension';
import dataSource from '../data-source';

(async () => {
  await createDatabase({
    options: dataSource.options,
    initialDatabase: 'app_db',
    ifNotExist: true
  });

  console.log('DATABASE CREATED SUCCESSFULLY');

  process.exit(0);
})();
