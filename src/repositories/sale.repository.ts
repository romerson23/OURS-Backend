import dataSource from '@src/db/data-source';
import { Sale } from '@src/db/entities/sale.entity';
import ResponseError from '@src/error';

const saleRepository = dataSource.getRepository(Sale).extend({
  async getByIdAndBranch(saleId: number, branchId: number) {
    if (Number.isNaN(saleId) || Number.isNaN(branchId)) throw new ResponseError(404, 'Sale is not found');
    const sale = await this.findOne({
      relations: {
        sale_items: {
          product: true,
          promotion: true
        },
        branch: true
      },
      where: {
        id: saleId,
        branch: {
          id: branchId
        }
      }
    });

    if (!sale) throw new ResponseError(404, 'Sale is not found');

    return sale;
  }
});

export default saleRepository;
