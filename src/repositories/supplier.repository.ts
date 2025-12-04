import dataSource from '@src/db/data-source';
import { Supplier } from '@src/db/entities/supplier.entity';
import ResponseError from '@src/error';

const supplierRepository = dataSource.getRepository(Supplier).extend({
  async getById(id: number) {
    if (Number.isNaN(id)) throw new ResponseError(404, 'Supplier is not found');
    const category = await this.findOne({
      relations: {
        branch: true
      },
      where: { id }
    });

    if (!category) throw new ResponseError(404, 'Supplier is not found');

    return category;
  }
});

export default supplierRepository;
