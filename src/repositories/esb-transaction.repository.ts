import dataSource from '@src/db/data-source';
import { ESBTransaction } from '@src/db/entities/esb_transaction.entity';

const esbTransactionRepository = dataSource.getRepository(ESBTransaction).extend({});

export default esbTransactionRepository;
