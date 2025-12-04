import dataSource from '@src/db/data-source';
import { Store } from '@src/db/entities/store.entity';

const storeRepository = dataSource.getRepository(Store).extend({});

export default storeRepository;
