import dataSource from '@src/db/data-source';
import { Inventory } from '@src/db/entities/inventory.entity';
import ResponseError from '@src/error';

const inventoryRepository = dataSource.getRepository(Inventory).extend({
  async getById(id: number) {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Inventory is not found');
    const expense = await this.findOne({
      relations: {
        product: true,
        branch: true
      },
      where: { id }
    });

    if (!expense) throw new ResponseError(404, 'Inventory is not found');

    return expense;
  }
});

export default inventoryRepository;
