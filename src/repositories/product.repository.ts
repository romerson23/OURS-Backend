import dataSource from '@src/db/data-source';
import { Product } from '@src/db/entities/product.entity';
import ResponseError from '@src/error';

const productRepository = dataSource.getRepository(Product).extend({
  async getManyByIds(ids: number[]) {
    if (!ids || ids.length <= 0) throw new ResponseError(404, 'Product is not found');
    const products = await this.createQueryBuilder('products')
      .where('products.id IN (:ids)', { ids })
      .getMany();

    if (products.length !== ids.length) {
      throw new ResponseError(404, 'Product is not found');
    }

    return products;
  },
  async getById(id: number) {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Product is not found');
    const category = await this.findOne({
      relations: {
        product_category: true,
        branch: true
      },
      where: {
        id
      }
    });

    if (!category) throw new ResponseError(404, 'Product is not found');

    return category;
  }
});

export default productRepository;
