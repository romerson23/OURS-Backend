import dataSource from '@src/db/data-source';
import { FinancialCategory } from '@src/db/entities/financial_category.entity';
import ResponseError from '@src/error';

const financialCategoryRepository = dataSource.getRepository(FinancialCategory).extend({
  async getById(id: number) {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Financial category is not found');
    const category = await this.findOne({
      relations: {
        financial_records: true,
        branch: true
      },
      where: {
        id
      }
    });

    if (!category) throw new ResponseError(404, 'Financial category is not found');

    return category;
  }
});

export default financialCategoryRepository;
