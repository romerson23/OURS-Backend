import dataSource from '@src/db/data-source';
import { ProductCategory } from '@src/db/entities/product_category.entity';
import ResponseError from '@src/error';

const productCategoryRepository = dataSource.getRepository(ProductCategory).extend({
  async getById(id: number) {
    if (Number.isNaN(id)) throw new ResponseError(404, 'Product category is not found');
    const category = await this.findOne({
      where: { id }
    });

    if (!category) throw new ResponseError(404, 'Product category is not found');

    return category;
  }
});

export default productCategoryRepository;
