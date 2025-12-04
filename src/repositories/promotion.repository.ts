import dataSource from '@src/db/data-source';
import { Promotion } from '@src/db/entities/promotion.entity';
import ResponseError from '@src/error';

const promotionRepository = dataSource.getRepository(Promotion).extend({
  async getById(id: number) {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Promotion is not found');
    const promotion = await this.findOne({
      relations: {
        product: true,
        branch: true
      },
      where: { id }
    });

    if (!promotion) throw new ResponseError(404, 'Promotion is not found');

    return promotion;
  }
});

export default promotionRepository;
