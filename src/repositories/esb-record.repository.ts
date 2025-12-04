import dataSource from '@src/db/data-source';
import { ESBRecord } from '@src/db/entities/esb_record.entity';
import ResponseError from '@src/error';

const esbRecordRepository = dataSource.getRepository(ESBRecord).extend({
  async getById(id: number): Promise<ESBRecord> {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'ESB record is not found');
    const esbRecord = await this.findOne({
      relations: {
        branch: true,
        financial_category: true
      },
      where: { id }
    });

    if (!esbRecord) throw new ResponseError(404, 'ESB Record is not found');

    return esbRecord;
  }
});

export default esbRecordRepository;
