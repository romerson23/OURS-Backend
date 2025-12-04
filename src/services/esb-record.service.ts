import dataSource from '@src/db/data-source';
import { ESBRecord } from '@src/db/entities/esb_record.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import esbRecordRepository from '@src/repositories/esb-record.repository';
import financialCategoryRepository from '@src/repositories/financial-category.repository';
import { FinancialCategoryTypes } from '@src/types/financial-category';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const storeValidation = z.object({
  name: z.string().trim().min(1, 'Is required'),
  account_number: z.string().trim().min(1, 'Is required'),
  type: z.enum(FinancialCategoryTypes, { message: 'Is not valid' }),
  percentage: z.number().gte(0, 'Is not valid').optional(),
  category_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const updateValidation = z.object({
  name: z.string().trim().min(1, 'Is required'),
  account_number: z.string().trim().min(1, 'Is required'),
  type: z.enum(FinancialCategoryTypes, { message: 'Is not valid' }),
  category_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const migrateBranchValidation = z.object({
  previous_branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
  targeted_branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;
type MigrateBranchValidation = z.infer<typeof migrateBranchValidation>;

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const branch = await branchRepository.getById(parsedBody.branch_id);
  const category = await financialCategoryRepository.getById(parsedBody.category_id);

  const esbRecord = new ESBRecord();
  esbRecord.name = parsedBody.name;
  esbRecord.account_number = parsedBody.account_number;
  esbRecord.financial_category = category;
  esbRecord.branch = branch;
  esbRecord.type = parsedBody.type;
  if (parsedBody.percentage) {
    esbRecord.percentage = parsedBody.percentage;
  }

  const savedESBRecord = await esbRecordRepository.save(esbRecord);

  return savedESBRecord;
}

async function getList(req: Request) {
  const { page, limit, offset, direction, search } = buildPaginationParams(req);
  const { branch_id, type } = req.query;

  const limitedRecordRows = await esbRecordRepository
    .createQueryBuilder('esb_records')
    .subQuery()
    .createQueryBuilder()
    .from(ESBRecord, 'esb_records')
    .select('esb_records.id')
    .where('esb_records.branch_id = :branch_id', {
      branch_id: Number(branch_id ?? 0)
    })
    .getMany();

  const recordIds = limitedRecordRows.map((v) => v.id);

  const queryBuilder = esbRecordRepository
    .createQueryBuilder('esb_records')
    .leftJoinAndSelect('esb_records.financial_category', 'financial_categories')
    .leftJoinAndSelect('esb_records.branch', 'branches');

  if (recordIds.length > 0) {
    queryBuilder.andWhere(
      'esb_records.id IN (:recordIds) AND (esb_records.name LIKE :name OR financial_categories.name LIKE :name) AND branches.id = :branch_id'.concat(
        type ? ' AND financial_categories.type = :type' : ''
      ),
      {
        recordIds,
        name: `%${search}%`,
        type,
        branch_id: Number(branch_id ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [esb_records, count] = await queryBuilder
    .limit(limit)
    .offset(offset)
    .orderBy(String(req.query.col ?? 'esb_records.id'), direction)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: esb_records.map((v) => ({
      id: v.id,
      name: v.name,
      category: v.financial_category.name,
      account_number: v.account_number,
      type: v.type,
      percentage: v.percentage,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const record = await esbRecordRepository.getById(Number(req.params.id));

  return record;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const record = await esbRecordRepository.getById(Number(req.params.id));
  const category = await financialCategoryRepository.getById(parsedBody.category_id as number);

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    record.id = record.id;
    record.name = parsedBody.name;
    record.financial_category = category;
    record.account_number = parsedBody.account_number;
    record.type = parsedBody.type;

    await queryRunner.manager.save(record);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { record_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(record_ids);
  if (!validateIds.success) throw new ResponseError(400, 'ESB Record ID is not valid');

  await esbRecordRepository
    .createQueryBuilder('esb_records')
    .delete()
    .where(`esb_records.id IN (${validateIds.data})`)
    .execute();
}

async function migrateBranch(req: Request) {
  const parsedBody = useValidator<MigrateBranchValidation>({
    data: req.body,
    schema: migrateBranchValidation
  });

  const previousBranch = await branchRepository.getById(parsedBody.previous_branch_id);
  const targetedBranch = await branchRepository.getById(parsedBody.targeted_branch_id);

  const rows = await esbRecordRepository
    .createQueryBuilder('esb_records')
    .leftJoin('esb_records.branch', 'branches')
    .where('esb_records.branch_id = :previousBranchId', {
      previousBranchId: previousBranch.id
    })
    .cache(3000)
    .getMany();

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  try {
    const records: ESBRecord[] = [];
    rows.forEach((rec) => {
      const record = esbRecordRepository.create({
        ...rec,
        branch: targetedBranch
      });
      records.push(record);
    });

    await queryRunner.manager.upsert(ESBRecord, records, { conflictPaths: ['id'] });

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy,
  migrateBranch
};
