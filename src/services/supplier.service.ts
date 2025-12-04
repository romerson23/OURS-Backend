import dataSource from '@src/db/data-source';
import { Supplier } from '@src/db/entities/supplier.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import supplierRepository from '@src/repositories/supplier.repository';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const storeValidation = z.object({
  name: z.string().trim().min(1, 'Is required'),
  website: z.string().trim().min(1, 'Is required'),
  address: z.string().trim().min(1, 'Is required'),
  contact: z.string().trim().min(1, 'Is required'),
  email: z.string().email({ message: 'Is invalid' }),
  note: z.string().trim().min(1, 'Is required').optional(),
  branch_id: z.coerce.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const updateValidation = z.object({
  name: z.string().trim().min(1, 'Is required').optional(),
  website: z.string().trim().min(1, 'Is required').optional(),
  address: z.string().trim().min(1, 'Is required').optional(),
  contact: z.string().trim().min(1, 'Is required').optional(),
  email: z.string().email({ message: 'Is invalid' }).optional(),
  note: z.string().trim().min(1, 'Is required').optional()
});

type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);
  const supplier = new Supplier();
  supplier.name = parsedBody?.name as string;
  supplier.website = parsedBody?.website as string;
  supplier.address = parsedBody?.address as string;
  supplier.contact = parsedBody?.contact as string;
  supplier.email = parsedBody?.email as string;
  supplier.note = parsedBody?.note as string;
  supplier.branch = branch;
  const result = await supplierRepository.save(supplier);

  const data = {
    id: result.id,
    name: result.name,
    website: result.website,
    address: result.address,
    contact: result.contact,
    email: result.email,
    note: result.note,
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

  const rawSuppplierRows = await supplierRepository
    .createQueryBuilder('suppliers')
    .subQuery()
    .createQueryBuilder()
    .from(Supplier, 'suppliers')
    .select('suppliers.id')
    .where('suppliers.branch_id = :branch_id', {
      branch_id: Number(branch_id ?? 0)
    })
    .getMany();

  const supplierIds = rawSuppplierRows.map((v) => v.id);

  const queryBuilder = supplierRepository
    .createQueryBuilder('suppliers')
    .select([
      'suppliers.id',
      'suppliers.name',
      'suppliers.website',
      'suppliers.address',
      'suppliers.contact',
      'suppliers.email'
    ])
    .leftJoinAndSelect('suppliers.branch', 'branches');

  if (supplierIds.length > 0) {
    queryBuilder.andWhere(
      'suppliers.id IN (:supplierIds) AND (suppliers.name LIKE :name OR suppliers.email LIKE :name) AND branches.id = :branch_id',
      {
        supplierIds,
        name: `%${search}%`,
        branch_id: Number(branch_id ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [suppliers, count] = await queryBuilder
    .orderBy(String(req.query.col ?? 'suppliers.id'), direction)
    .limit(limit)
    .offset(offset)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: suppliers.map((v) => ({
      id: v.id,
      name: v.name,
      website: v.website,
      address: v.address,
      contact: v.contact,
      email: v.email
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const supplier = await supplierRepository.getById(Number(req.params.id));

  const data = {
    id: supplier.id,
    name: supplier.name,
    website: supplier.website,
    address: supplier.address,
    contact: supplier.contact,
    email: supplier.email,
    note: supplier.note,
    created_at: supplier.created_at,
    updated_at: supplier.updated_at,
    branch: {
      id: supplier.branch.id,
      name: supplier.branch.name
    }
  };

  return data;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const supplier = await supplierRepository.getById(Number(req.params.id));

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    supplier.name = parsedBody?.name as string;
    supplier.website = parsedBody?.website as string;
    supplier.address = parsedBody?.address as string;
    supplier.contact = parsedBody?.contact as string;
    supplier.email = parsedBody?.email as string;
    supplier.note = parsedBody?.note as string;
    await queryRunner.manager.save(supplier);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { supplier_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(supplier_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Supplier ID is not valid');

  await supplierRepository
    .createQueryBuilder('suppliers')
    .softDelete()
    .where(`suppliers.id IN (${validateIds.data})`)
    .execute();
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy
};
