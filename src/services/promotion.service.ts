import dataSource from '@src/db/data-source';
import { Promotion } from '@src/db/entities/promotion.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import productRepository from '@src/repositories/product.repository';
import promotionRepository from '@src/repositories/promotion.repository';
import type { PromotionStatus, PromotionType } from '@src/types/promotion';
import { PROMOTION_STATUS, PROMOTION_TYPES } from '@src/types/promotion';
import { useDayjs } from '@src/utils/dayjs';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const storeValidation = z
  .object({
    price: z.number({ message: 'Is invalid type' }).min(1, 'Is required'),
    start_date: z.string().datetime({ offset: true }),
    end_date: z.string().datetime({ offset: true }),
    product_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
    type: z.enum(PROMOTION_TYPES, { message: 'Is not valid' }),
    branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
  })
  .refine((data) => useDayjs(data.start_date).isBefore(useDayjs(data.end_date)), {
    path: ['start_date'],
    message: 'Is invalid date'
  });

const updateValidation = z
  .object({
    price: z.number({ message: 'Is invalid type' }).min(1, 'Is required').optional(),
    start_date: z.string().datetime({ offset: true }).optional(),
    end_date: z.string().datetime({ offset: true }).optional(),
    product_id: z.number({ message: 'Is not valid' }).min(1, 'Is required').optional(),
    status: z.enum(PROMOTION_STATUS, { message: 'Is not valid' }).optional(),
    type: z.enum(PROMOTION_TYPES, { message: 'Is not valid' }).optional()
  })
  .refine((data) => useDayjs(data.start_date).isBefore(useDayjs(data.end_date)), {
    path: ['start_date'],
    message: 'Is invalid date'
  });

type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const existingPromotion = await promotionRepository
    .createQueryBuilder('promotions')
    .leftJoinAndSelect('promotions.product', 'products')
    .where(
      `
      (
        (promotions.start_date BETWEEN :start_date AND :end_date) OR 
        (promotions.end_date BETWEEN :start_date AND :end_date) OR
        (promotions.start_date <= :start_date AND promotions.end_date >= :end_date)
      )
      AND promotions.status != 'inactive'
      AND products.id = :product_id
    `,
      {
        start_date: parsedBody?.start_date,
        end_date: parsedBody?.end_date,
        product_id: Number(parsedBody?.product_id)
      }
    )
    .getOne();

  if (existingPromotion)
    throw new ResponseError(
      400,
      `Product already has an active promotion between ${useDayjs(parsedBody?.start_date).format('YYYY-MM-DD')} and ${useDayjs(parsedBody?.end_date).format('YYYY-MM-DD')}`
    );

  const product = await productRepository.getById(parsedBody?.product_id as number);
  const branch = await branchRepository.getById(parsedBody?.branch_id as number);

  const promotion = new Promotion();
  promotion.price = parsedBody?.price as number;
  promotion.start_date = parsedBody?.start_date as unknown as Date;
  promotion.end_date = parsedBody?.end_date as unknown as Date;
  promotion.type = parsedBody?.type as PromotionType;
  promotion.status = 'active';
  promotion.product = product;
  promotion.branch = branch;
  const result = await promotionRepository.save(promotion);

  const data = {
    id: result.id,
    price: Number(result.price),
    start_date: result.start_date,
    end_date: result.end_date,
    product: {
      id: result.product.id,
      name: result.product.name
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

  const rawPromotionRows = await promotionRepository
    .createQueryBuilder('promotions')
    .subQuery()
    .createQueryBuilder()
    .from(Promotion, 'promotions')
    .select('promotions.id')
    .where('promotions.branch_id = :branch_id', {
      branch_id: Number(branch_id ?? 0)
    })
    .getMany();

  const promotionIds = rawPromotionRows.map((v) => v.id);

  const queryBuilder = promotionRepository
    .createQueryBuilder('promotions')
    .leftJoinAndSelect('promotions.product', 'products')
    .leftJoinAndSelect('promotions.branch', 'branches');

  if (promotionIds.length > 0) {
    queryBuilder.andWhere(
      'promotions.id IN (:promotionIds) AND (products.name LIKE :name OR promotions.type LIKE :name) AND branches.id = :branch_id',
      {
        promotionIds,
        name: `%${search}%`,
        branch_id: Number(branch_id ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [promotions, count] = await queryBuilder
    .orderBy(String(req.query.col ?? 'promotions.id'), direction)
    .limit(limit)
    .offset(offset)
    // .cache(3000)
    .getManyAndCount();

  const currentDate = new Date().toISOString();

  const data = {
    page,
    limit,
    total: count,
    rows: promotions.map((v) => ({
      id: v.id,
      price: Number(v.price),
      start_date: v.start_date,
      end_date: v.end_date,
      type: v.type,
      status:
        v.status !== 'inactive'
          ? useDayjs(currentDate).isAfter(useDayjs(v.end_date))
            ? 'completed'
            : 'on_going'
          : 'inactive',
      product: {
        id: v.product.id,
        name: v.product.name
      },
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const promotion = await promotionRepository.getById(Number(req.params.id));
  const currentDate = new Date().toISOString();

  const data = {
    id: promotion.id,
    price: Number(promotion.price),
    start_date: promotion.start_date,
    end_date: promotion.end_date,
    type: promotion.type,
    status:
      promotion.status !== 'inactive'
        ? useDayjs(currentDate).isAfter(useDayjs(promotion.end_date))
          ? 'completed'
          : 'on_going'
        : 'inactive',
    created_at: promotion.created_at,
    updated_at: promotion.updated_at,
    product: {
      id: promotion.product.id,
      name: promotion.product.name
    },
    branch: {
      id: promotion.branch.id,
      name: promotion.branch.name
    }
  };

  return data;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const existingPromotion = await promotionRepository
    .createQueryBuilder('promotions')
    .leftJoinAndSelect('promotions.product', 'products')
    .where(
      `
      (
        (promotions.start_date BETWEEN :start_date AND :end_date) OR 
        (promotions.end_date BETWEEN :start_date AND :end_date) OR
        (promotions.start_date <= :start_date AND promotions.end_date >= :end_date)
      )
      AND promotions.status != 'inactive'
      AND products.id = :product_id
      AND promotions.id != :promotion_id
    `,
      {
        start_date: parsedBody?.start_date,
        end_date: parsedBody?.end_date,
        product_id: Number(parsedBody?.product_id),
        promotion_id: Number(req.params.id)
      }
    )
    .getOne();

  if (existingPromotion && parsedBody?.status === 'active')
    throw new ResponseError(
      400,
      `Product already has an active promotion between ${useDayjs(parsedBody?.start_date).format('YYYY-MM-DD')} and ${useDayjs(parsedBody?.end_date).format('YYYY-MM-DD')}`
    );

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  const promotion = await promotionRepository.getById(Number(req.params.id));

  try {
    promotion.price = parsedBody?.price as number;
    promotion.status = parsedBody?.status as PromotionStatus;
    promotion.type = parsedBody?.type as PromotionType;
    promotion.start_date = parsedBody?.start_date as unknown as Date;
    promotion.end_date = parsedBody?.end_date as unknown as Date;
    await queryRunner.manager.save(promotion);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { promotion_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(promotion_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Promotion ID is not valid');

  await promotionRepository
    .createQueryBuilder('promotions')
    .softDelete()
    .where(`promotions.id IN (${validateIds.data})`)
    .execute();
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy
};
