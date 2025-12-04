import dataSource from '@src/db/data-source';
import { FinancialPercentage } from '@src/db/entities/financial_percentage.entity';
import ResponseError from '@src/error';

const financialPercentageRepository = dataSource.getRepository(FinancialPercentage).extend({
  async getById(id: number) {
    if (Number.isNaN(id)) throw new ResponseError(404, 'Financial percentage is not found');
    const percentage = await this.findOne({
      relations: {
        financial_category: true,
        branch: true
      },
      where: {
        id
      }
    });

    if (!percentage) throw new ResponseError(404, 'Financial percentage is not found');

    return percentage;
  }
});

export default financialPercentageRepository;
