import dataSource from '@src/db/data-source';
import { Promotion } from '@src/db/entities/promotion.entity';
import { Sale } from '@src/db/entities/sale.entity';
import { SaleItem } from '@src/db/entities/sale_item.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import productRepository from '@src/repositories/product.repository';
import saleRepository from '@src/repositories/sale.repository';
import type { PaymentStatus } from '@src/types/sale';
import { PaymentStatusTypes } from '@src/types/sale';
import type { DateOptions } from '@src/utils/date';
import { filterOptions, getDates, isValidDate } from '@src/utils/date';
import { useDayjs } from '@src/utils/dayjs';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const itemValidation = z.object({
  quantity: z.number().min(1, 'Is required'),
  product_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const storeValidation = z.object({
  reference_number: z.string().trim().min(1, 'Is required'),
  customer: z.string().trim().min(1, 'Is required'),
  date: z.string().datetime({ offset: true }),
  payment_status: z.enum(PaymentStatusTypes, { message: 'Is not valid' }),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
  items: z.array(itemValidation).min(1, 'Is not valid')
});

const updateValidation = z.object({
  reference_number: z.string().trim().min(1, 'Is required').optional(),
  customer: z.string().trim().min(1, 'Is required').optional(),
  date: z.string().datetime({ offset: true }).optional(),
  payment_status: z.enum(PaymentStatusTypes, { message: 'Is not valid' }).optional(),
  items: z.array(itemValidation).min(1, 'Is not valid')
});

type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;
type Items = Pick<StoreValidation, 'items'>['items'];

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const products = await productRepository.getManyByIds(
      parsedBody?.items.map((v) => v.product_id) as number[]
    );
    const branch = await branchRepository.getById(parsedBody?.branch_id as number);

    const sale = new Sale();
    sale.reference_number = parsedBody?.reference_number as string;
    sale.customer = parsedBody?.customer as string;
    sale.date = parsedBody?.date as unknown as Date;
    sale.payment_status = parsedBody?.payment_status as PaymentStatus;
    sale.branch = branch;
    const savedSale = await queryRunner.manager.save(sale);

    const activePromotions = await queryRunner.manager
      .createQueryBuilder()
      .select('promotions')
      .from(Promotion, 'promotions')
      .leftJoinAndSelect('promotions.product', 'products')
      .where(
        'promotions.product_id IN (:product_ids) AND (:date BETWEEN promotions.start_date AND promotions.end_date) AND promotions.status != "inactive"',
        {
          product_ids: parsedBody?.items.map((item) => item.product_id),
          date: savedSale.date
        }
      )
      .getMany();

    const saleItems: Pick<SaleItem, 'product' | 'sale'>[] = [];
    products.forEach(async (product) => {
      const item = new SaleItem();
      item.product_quantity = parsedBody?.items.find((item) => item.product_id === product.id)
        ?.quantity as number;
      item.product = product;
      item.sale = savedSale;
      item.promotion = activePromotions.find((promotion) => promotion.product.id === product.id) as Promotion;
      saleItems.push(item);
    });

    await queryRunner.manager.save(saleItems);

    await queryRunner.commitTransaction();

    const data = {
      id: savedSale.id,
      reference_number: savedSale.reference_number,
      customer: savedSale.customer,
      date: savedSale.date,
      payment_status: savedSale.payment_status,
      created_at: savedSale.created_at,
      updated_at: savedSale.updated_at
    };

    return data;
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function getList(req: Request) {
  const { page, limit, offset, direction, search } = buildPaginationParams(req);
  const { branch_id, range, start_date, end_date } = req.query;
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : '') as DateOptions;

  if (
    opt === 'custom' &&
    (!isValidDate(start_date) ||
      !isValidDate(end_date) ||
      !useDayjs(end_date as string).isSameOrAfter(start_date as string))
  ) {
    throw new ResponseError(400, 'Invalid date range');
  }

  const dates =
    opt !== 'custom'
      ? getDates(opt)
      : getDates(opt, { startDate: String(start_date), endDate: end_date as string });

  const limitedSaleRows = await saleRepository
    .createQueryBuilder('sales')
    .subQuery()
    .createQueryBuilder()
    .from(Sale, 'sales')
    .select('sales.id')
    .where(
      '(sales.reference_number LIKE :keyword OR sales.customer LIKE :keyword) AND sales.branch_id = :branch_id'.concat(
        range && opt ? ' AND CONVERT(sales.date, DATE) IN (:dates)' : ''
      ),
      {
        keyword: `%${search}%`,
        branch_id: Number(branch_id ?? 0),
        dates
      }
    )
    .getMany();

  const saleIds = limitedSaleRows.map((v) => v.id);

  const queryBuilder = saleRepository
    .createQueryBuilder('sales')
    .leftJoinAndSelect('sales.branch', 'branches')
    .leftJoinAndSelect('sales.sale_items', 'sale_items')
    .leftJoinAndSelect('sale_items.product', 'products')
    .leftJoinAndSelect('sale_items.promotion', 'promotions');

  if (saleIds.length > 0) {
    queryBuilder.andWhere('sales.id IN (:saleIds) AND branches.id = :branch_id', {
      saleIds,
      branch_id: Number(branch_id ?? 0)
    });
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [sales, count] = await queryBuilder
    .orderBy(String(req.query.col ?? 'sales.id'), direction)
    .limit(limit)
    .offset(offset)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: sales.map((v) => ({
      id: v.id,
      reference_number: v.reference_number,
      customer: v.customer,
      date: v.date,
      payment_status: v.payment_status,
      total: v.sale_items.reduce(
        (prev, curr) =>
          (prev += curr.product_quantity * (curr.promotion?.price ?? curr.product?.selling_price)),
        0
      ),
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const { branch_id } = req.query;
  const sale = await saleRepository.getByIdAndBranch(Number(req.params.id), Number(branch_id));

  const data = {
    id: sale.id,
    reference_number: sale.reference_number,
    customer: sale.customer,
    date: sale.date,
    payment_status: sale.payment_status,
    created_at: sale.created_at,
    updated_at: sale.updated_at,
    branch: {
      id: sale.branch.id,
      name: sale.branch.name
    },
    items: sale.sale_items.map((item) => ({
      quantity: item.product_quantity,
      product: {
        id: item.product.id,
        name: item.product.name,
        code: item.product.code,
        selling_price: Number(item.product.selling_price)
      },
      promotion: item.promotion && {
        id: item.promotion.id,
        price: Number(item.promotion.price),
        start_date: item.promotion.start_date,
        end_date: item.promotion.end_date
      }
    }))
  };

  return data;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });
  const { branch_id } = req.query;

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const items = parsedBody?.items as Items;
    const products = await productRepository.getManyByIds(items.map((v) => v.product_id) as number[]);
    const sale = await saleRepository.getByIdAndBranch(Number(req.params.id), Number(branch_id));

    sale.reference_number = parsedBody?.reference_number as string;
    sale.customer = parsedBody?.customer as string;
    sale.date = parsedBody?.date as unknown as Date;
    sale.payment_status = parsedBody?.payment_status as PaymentStatus;
    const savedSale = await queryRunner.manager.save(sale);

    const activePromotions = await queryRunner.manager
      .createQueryBuilder()
      .select('promotions')
      .from(Promotion, 'promotions')
      .leftJoinAndSelect('promotions.product', 'products')
      .where(
        'promotions.product_id IN (:product_ids) AND (:date BETWEEN promotions.start_date AND promotions.end_date )AND promotions.status != "inactive"',
        {
          product_ids: items.map((item) => item.product_id),
          date: savedSale.date
        }
      )
      .getMany();

    const existingSaleItem = await queryRunner.manager
      .createQueryBuilder()
      .select('sale_items')
      .from(SaleItem, 'sale_items')
      .where('sale_items.sale_id = :sale_id', {
        sale_id: savedSale.id
      })
      .leftJoinAndSelect('sale_items.product', 'products')
      .getMany();

    const existingProducts = existingSaleItem.map((sale_item) => sale_item.product.id);

    const saleItems: Pick<SaleItem, 'product' | 'sale'>[] = [];
    products.forEach((product) => {
      if (existingProducts.indexOf(product.id) === -1) {
        const item = new SaleItem();
        item.product_quantity = items.find((item) => item.product_id === product.id)?.quantity as number;
        item.product = product;
        item.sale = savedSale;
        item.promotion = activePromotions.find(
          (promotion) => promotion.product.id === product.id
        ) as Promotion;
        saleItems.push(item);
      }
    });

    products.forEach((product) => {
      if (existingProducts.indexOf(product.id) !== -1) {
        const item = existingSaleItem.find((v) => v.product.id === product.id) as SaleItem;
        item.product_quantity = items.find((item) => item.product_id === product.id)?.quantity as number;
        item.promotion = activePromotions.find(
          (promotion) => promotion.product.id === product.id
        ) as Promotion;
        saleItems.push(item);
      }
    });

    const saleItemsToDelete = existingProducts.filter(
      (v) => products.map((product) => product.id).indexOf(v) === -1
    );

    if (saleItemsToDelete.length > 0) {
      await queryRunner.manager
        .createQueryBuilder()
        .from(SaleItem, 'sale_items')
        .softDelete()
        .where('sale_items.product_id IN (:deleteIds) AND sale_items.sale_id = :savedId', {
          deleteIds: saleItemsToDelete,
          savedId: savedSale.id
        })
        .execute();
    }

    await queryRunner.manager.save(saleItems);

    await queryRunner.commitTransaction();

    return true;
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { sale_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(sale_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Sale ID is not valid');

  await saleRepository
    .createQueryBuilder('sales')
    .softDelete()
    .where(`sales.id IN (${validateIds.data})`)
    .execute();
}

async function exportSale(req: Request) {
  const { branch_id, range, start_date, end_date } = req.query;
  const opt = (filterOptions.indexOf(range as DateOptions) !== -1 ? range : '') as DateOptions;

  if (
    opt === 'custom' &&
    (!isValidDate(start_date) ||
      !isValidDate(end_date) ||
      !useDayjs(end_date as string).isSameOrAfter(start_date as string))
  ) {
    throw new ResponseError(400, 'Invalid date range');
  }

  const dates =
    opt !== 'custom'
      ? getDates(opt)
      : getDates(opt, { startDate: String(start_date), endDate: end_date as string });

  const limitedSaleRows = await saleRepository
    .createQueryBuilder('sales')
    .subQuery()
    .createQueryBuilder()
    .from(Sale, 'sales')
    .select('sales.id')
    .where(
      'sales.branch_id = :branch_id'.concat(range && opt ? ' AND CONVERT(sales.date, DATE) IN (:dates)' : ''),
      {
        branch_id: Number(branch_id ?? 0),
        dates
      }
    )
    .getMany();

  const saleIds = limitedSaleRows.map((v) => v.id);

  const queryBuilder = saleRepository
    .createQueryBuilder('sales')
    .leftJoinAndSelect('sales.sale_items', 'sale_items')
    .leftJoinAndSelect('sale_items.product', 'products')
    .leftJoinAndSelect('sale_items.promotion', 'promotions');

  if (saleIds.length > 0) {
    queryBuilder.andWhere('sales.id IN (:saleIds)', { saleIds });
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const sales = await queryBuilder.cache(3000).getMany();

  const data = {
    headers: ['SALE ID', 'REFERENCE NUMBER', 'CUSTOMER', 'DATE', 'PAYMENT STATUS', 'TOTAL'],
    rows: sales.map((v) => ({
      id: v.id,
      reference_number: v.reference_number,
      customer: v.customer,
      date: v.date,
      payment_status: v.payment_status,
      total: v.sale_items.reduce(
        (prev, curr) =>
          (prev += curr.product_quantity * (curr.promotion?.price ?? curr.product?.selling_price)),
        0
      )
    }))
  };

  return data;
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy,
  exportSale
};
