import dataSource from '@src/db/data-source';
import { FinancialRecord } from '@src/db/entities/financial_record.entity';
import ResponseError from '@src/error';

const financialRecordRepository = dataSource.getRepository(FinancialRecord).extend({
  async getById(id: number) {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Financial record is not found');
    const record = await this.findOne({
      relations: {
        financial_category: true
      },
      where: { id }
    });

    if (!record) throw new ResponseError(404, 'Financial record is not found');

    return record;
  },
  async getByIdAndType(id: number, type: 'expense' | 'income') {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Financial record is not found');
    const record = await this.findOne({
      relations: {
        financial_category: true
      },
      where: {
        id,
        financial_category: {
          type
        }
      }
    });

    if (!record) throw new ResponseError(404, 'Financial record is not found');

    return record;
  },
  async getParent(id: number) {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Parent is not found');
    const parent = await this.findOne({
      where: { id }
    });

    if (!parent) throw new ResponseError(404, 'Parent is not found');

    return parent;
  }
});

export default financialRecordRepository;
