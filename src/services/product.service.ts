import dataSource from '@src/db/data-source';
import { Product } from '@src/db/entities/product.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import productCategoryRepository from '@src/repositories/product-category.repository';
import productRepository from '@src/repositories/product.repository';
import promotionRepository from '@src/repositories/promotion.repository';
import { toArray } from '@src/utils/helpers';
import { buildPaginationParams } from '@src/utils/pagination';
import { validateUploadedFile } from '@src/utils/uploader';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const storeValidation = z.object({
  name: z.string().trim().min(1, 'Is required'),
  code: z.string().trim().min(1, 'Is required'),
  cost_of_goods_sold: z.coerce.number({ message: 'Is invalid type' }).min(1, 'Is required'),
  selling_price: z.coerce.number({ message: 'Is invalid type' }).min(1, 'Is required'),
  description: z.string().optional(),
  product_category_id: z.coerce.number({ message: 'Is not valid' }).min(1, 'Is required'),
  branch_id: z.coerce.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const updateValidation = z.object({
  name: z.string().trim().min(1, 'Is required').optional(),
  code: z.string().trim().min(1, 'Is required').optional(),
  cost_of_goods_sold: z.coerce.number({ message: 'Is invalid type' }).min(1, 'Is required').optional(),
  selling_price: z.coerce.number({ message: 'Is invalid type' }).min(1, 'Is required').optional(),
  description: z.string().optional(),
  product_category_id: z.coerce.number({ message: 'Is not valid' }).min(1, 'Is required').optional()
});

type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const reqFile = toArray<Express.Multer.File>(req.files).find(
    (v) => v.fieldname === 'image'
  ) as Express.Multer.File;

  const validatedFile = validateUploadedFile(reqFile, {
    mimes: ['image/jpeg', 'image/png']
  });

  const productCategory = await productCategoryRepository.getById(parsedBody?.product_category_id as number);
  const branch = await branchRepository.getById(parsedBody?.branch_id as number);

  const product = new Product();
  product.name = parsedBody?.name as string;
  product.code = parsedBody?.code as string;
  product.cost_of_goods_sold = parsedBody?.cost_of_goods_sold as number;
  product.selling_price = parsedBody?.selling_price as number;
  product.description = parsedBody?.description as string;
  product.image = validatedFile?.filename as string;
  product.product_category = productCategory;
  product.branch = branch;
  const result = await productRepository.save(product);

  const data = {
    id: result.id,
    name: result.name,
    code: result.code,
    cost_of_goods_sold: result.cost_of_goods_sold,
    selling_price: result.selling_price,
    description: result.description,
    image: result.image && '/public/'.concat(result.image as string),
    category: {
      id: result.product_category.id,
      name: result.product_category.name
    },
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

  const rawProducts = await productRepository
    .createQueryBuilder('products')
    .subQuery()
    .createQueryBuilder()
    .from(Product, 'products')
    .select('products.id')
    .limit(limit)
    .offset(offset)
    .getMany();

  const productIds = rawProducts.map((v) => v.id);

  const queryBuilder = productRepository
    .createQueryBuilder('products')
    .leftJoinAndSelect('products.branch', 'branches');

  if (productIds.length > 0) {
    queryBuilder.where(
      `
        (products.name LIKE :name OR products.code LIKE :name) 
        AND products.branch_id = :branch_id 
        AND branches.id = :branch_id
      `,
      {
        name: `%${search}%`,
        branch_id: Number(branch_id ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [products, count] = await queryBuilder
    .orderBy(String(req.query.col ?? 'products.id'), direction)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: products.map((v) => ({
      id: v.id,
      name: v.name,
      code: v.code,
      cost_of_goods_sold: Number(v.cost_of_goods_sold),
      selling_price: Number(v.selling_price),
      description: v.description,
      image: v.image && '/public/'.concat(v.image as string),
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const product = await productRepository.getById(Number(req.params.id));

  const currentDate = new Date().toISOString();

  const activePromotions = await promotionRepository
    .createQueryBuilder('promotions')
    .leftJoinAndSelect('promotions.product', 'products')
    .where(
      'promotions.product_id = :product_id AND (:date BETWEEN promotions.start_date AND promotions.end_date) AND promotions.status != "inactive"',
      {
        product_id: product.id,
        date: currentDate
      }
    )
    .getOne();

  const data = {
    id: product.id,
    name: product.name,
    code: product.code,
    cost_of_goods_sold: Number(product.cost_of_goods_sold),
    selling_price: Number(product.selling_price),
    description: product.description,
    image: product.image && '/public/'.concat(product.image as string),
    created_at: product.created_at,
    updated_at: product.updated_at,
    category: {
      id: product.product_category.id,
      name: product.product_category.name
    },
    branch: {
      id: product.branch.id,
      name: product.branch.name
    },
    active_promotion: activePromotions && {
      id: activePromotions.id,
      price: Number(activePromotions.price),
      start_date: activePromotions.start_date,
      end_date: activePromotions.end_date,
      type: activePromotions.type,
      status: activePromotions.status
    }
  };

  return data;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const reqFile = toArray<Express.Multer.File>(req.files).find(
    (v) => v.fieldname === 'image'
  ) as Express.Multer.File;

  const validatedFile = validateUploadedFile(reqFile, {
    mimes: ['image/jpeg', 'image/png']
  });

  const product = await productRepository.getById(Number(req.params.id));
  const productCategory = await productCategoryRepository.getById(parsedBody?.product_category_id as number);

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    product.name = parsedBody?.name as string;
    product.code = parsedBody?.code as string;
    product.cost_of_goods_sold = parsedBody?.cost_of_goods_sold as number;
    product.selling_price = parsedBody?.selling_price as number;
    product.description = parsedBody?.description as string;
    product.image = validatedFile?.filename as string;
    product.product_category = productCategory;
    await productRepository.save(product);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { product_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(product_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Product ID is not valid');

  await productRepository
    .createQueryBuilder('products')
    .softDelete()
    .where(`products.id IN (${validateIds.data})`)
    .execute();
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy
};
