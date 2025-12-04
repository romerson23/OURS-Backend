import dataSource from '@src/db/data-source';
import { ProductCategory } from '@src/db/entities/product_category.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import productCategoryRepository from '@src/repositories/product-category.repository';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const storeValidation = z.object({
  name: z.string().trim().min(1, 'Is required'),
  branch_id: z.coerce.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const updateValidation = z.object({
  name: z.string().trim().min(1, 'Is required').optional(),
  branch_id: z.coerce.number({ message: 'Is not valid' }).min(1, 'Is required').optional()
});

type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);

  const productCategory = new ProductCategory();
  productCategory.name = parsedBody?.name as string;
  productCategory.branch = branch;
  const result = await productCategoryRepository.save(productCategory);

  const data = {
    id: result.id,
    name: result.name,
    branch: {
      id: result.branch.id,
      name: result.branch.name
    }
  };

  return data;
}

async function getList(req: Request) {
  const { page, limit, offset, direction, search } = buildPaginationParams(req);
  const { branch_id } = req.query;

  const rawProductCategoriyRows = await productCategoryRepository
    .createQueryBuilder('product_categories')
    .subQuery()
    .createQueryBuilder()
    .from(ProductCategory, 'product_categories')
    .select('product_categories.id')
    .where('product_categories.branch_id = :branch_id', {
      branch_id: Number(branch_id ?? 0)
    })
    .getMany();

  const productCategoryIds = rawProductCategoriyRows.map((v) => v.id);

  const queryBuilder = productCategoryRepository
    .createQueryBuilder('product_categories')
    .leftJoinAndSelect('product_categories.branch', 'branches');

  if (productCategoryIds.length > 0) {
    queryBuilder.andWhere(
      'product_categories.id IN (:productCategoryIds) AND product_categories.name LIKE :name AND branches.id = :branch_id',
      {
        productCategoryIds,
        name: `%${search}%`,
        branch_id: Number(branch_id ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [product_categories, count] = await queryBuilder
    .orderBy(String(req.query.col ?? 'product_categories.id'), direction)
    .limit(limit)
    .offset(offset)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: product_categories.map((v) => ({
      id: v.id,
      name: v.name,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const category = await productCategoryRepository.getById(Number(req.params.id));

  return category;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const category = await productCategoryRepository.getById(Number(req.params.id));

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    category.name = parsedBody?.name as string;
    await productCategoryRepository.save(category);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { product_category_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(product_category_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Product Category ID is not valid');

  await productCategoryRepository
    .createQueryBuilder('product_categories')
    .softDelete()
    .where(`product_categories.id IN (${validateIds.data})`)
    .execute();
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy
};
