import dataSource from '@src/db/data-source';
import { Inventory } from '@src/db/entities/inventory.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import inventoryRepository from '@src/repositories/inventory.repository';
import productRepository from '@src/repositories/product.repository';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const storeValidation = z.object({
  stock: z.number().positive().max(65535, 'Is exceeds the maximum value'),
  product_id: z.coerce.number({ message: 'Is not valid' }).min(1, 'Is required'),
  branch_id: z.coerce.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const updateValidation = z.object({
  stock: z.number().positive().max(65535, 'Is exceeds the maximum value').optional()
});

type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const existingInventory = await inventoryRepository
    .createQueryBuilder('inventories')
    .leftJoinAndSelect('inventories.product', 'products')
    .where('products.id = :product_id', {
      product_id: Number(parsedBody?.product_id)
    })
    .getOne();

  if (existingInventory) throw new ResponseError(400, 'Inventory already created for this product');

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);
  const product = await productRepository.getById(parsedBody?.product_id as number);

  const inventory = new Inventory();
  inventory.stock = parsedBody?.stock as number;
  inventory.product = product;
  inventory.branch = branch;
  const result = await inventoryRepository.save(inventory);

  const data = {
    name: result.product.name,
    cogs: Number(result.product.cost_of_goods_sold),
    stock: result.stock,
    estimate_value: result.stock * result.product.cost_of_goods_sold,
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

  const rawInventories = await inventoryRepository
    .createQueryBuilder('inventories')
    .subQuery()
    .createQueryBuilder()
    .from(Inventory, 'inventories')
    .select('inventories.id')
    .where('inventories.branch_id = :branch_id', {
      branch_id: Number(branch_id ?? 0)
    })
    .getMany();

  const inventoryIds = rawInventories.map((v) => v.id);

  const queryBuilder = inventoryRepository
    .createQueryBuilder('inventories')
    .leftJoinAndSelect('inventories.product', 'products')
    .leftJoinAndSelect('inventories.branch', 'branches');

  if (inventoryIds.length > 0) {
    queryBuilder.where('products.name LIKE :name AND branches.id = :branch_id', {
      name: `%${search}%`,
      branch_id: Number(branch_id ?? 0)
    });
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [inventories, count] = await queryBuilder
    .limit(limit)
    .offset(offset)
    .orderBy(String(req.query.col ?? 'inventories.id'), direction)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: inventories.map((v) => ({
      id: v.id,
      name: v.product.name,
      stock: v.stock,
      cogs: Number(v.product.cost_of_goods_sold),
      estimate_value: v.stock * Number(v.product.cost_of_goods_sold),
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const inventory = await inventoryRepository.getById(Number(req.params.id));

  const data = {
    name: inventory.product.name,
    cogs: Number(inventory.product.cost_of_goods_sold),
    stock: inventory.stock,
    estimate_value: inventory.stock * inventory.product.cost_of_goods_sold,
    branch: {
      id: inventory.branch.id,
      name: inventory.branch.name
    }
  };

  return data;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const inventory = await inventoryRepository.getById(Number(req.params.id));

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    inventory.stock = parsedBody?.stock as number;
    await queryRunner.manager.save(inventory);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { inventory_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(inventory_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Inventory ID is not valid');

  await inventoryRepository
    .createQueryBuilder('inventories')
    .softDelete()
    .where(`inventories.id IN (${validateIds.data})`)
    .execute();
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy
};
