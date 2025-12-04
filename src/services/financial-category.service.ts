import dataSource from '@src/db/data-source';
import { FinancialCategory } from '@src/db/entities/financial_category.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import financialCategoryRepository from '@src/repositories/financial-category.repository';
import type { CategoryType } from '@src/types/financial-category';
import { FinancialCategoryTypes } from '@src/types/financial-category';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const storeValidation = z.object({
  name: z.string().trim().min(1, 'Is required'),
  type: z.enum(FinancialCategoryTypes, { message: 'Is not valid' }),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const updateValidation = z.object({
  name: z.string().trim().min(1, 'Is required').optional(),
  type: z.enum(FinancialCategoryTypes, { message: 'Is not valid' }).optional()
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

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);

  const financialCategory = new FinancialCategory();
  financialCategory.name = parsedBody?.name as string;
  financialCategory.type = parsedBody?.type as CategoryType;
  financialCategory.branch = branch;
  const result = await financialCategoryRepository.save(financialCategory);

  return result;
}

async function getList(req: Request) {
  const { page, limit, offset, col, direction, search } = buildPaginationParams(req);
  const { type, branch_id } = req.query;

  const [financial_categories, count] = await financialCategoryRepository
    .createQueryBuilder('financial_categories')
    .where(
      'financial_categories.name LIKE :name AND financial_categories.branch_id = :branch_id'.concat(
        type ? ' AND financial_categories.type = :type' : ''
      ),
      {
        name: `%${search}%`,
        type,
        branch_id: Number(branch_id ?? 0)
      }
    )
    .orderBy(col, direction)
    .limit(limit)
    .offset(offset)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: financial_categories.map((v) => ({
      id: v.id,
      name: v.name,
      type: v.type,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const category = await financialCategoryRepository.getById(Number(req.params.id));

  return category;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const category = await financialCategoryRepository.getById(Number(req.params.id));

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    category.name = parsedBody?.name as string;
    category.type = parsedBody?.type as CategoryType;
    await queryRunner.manager.save(category);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { category_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(category_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Financial Category ID is not valid');

  await financialCategoryRepository
    .createQueryBuilder('financial_categories')
    .delete()
    .where(`financial_categories.id IN (${validateIds.data})`)
    .execute();
}

async function migrateBranch(req: Request) {
  const parsedBody = useValidator<MigrateBranchValidation>({
    data: req.body,
    schema: migrateBranchValidation
  });

  const previousBranch = await branchRepository.getById(parsedBody.previous_branch_id);
  const targetedBranch = await branchRepository.getById(parsedBody.targeted_branch_id);

  const rows = await financialCategoryRepository
    .createQueryBuilder('financial_categories')
    .leftJoin('financial_categories.branch', 'branches')
    .where('financial_categories.branch_id = :previousBranchId', {
      previousBranchId: previousBranch.id
    })
    .cache(3000)
    .getMany();

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  try {
    const categories: FinancialCategory[] = [];
    rows.forEach((cat) => {
      const category = financialCategoryRepository.create({
        ...cat,
        branch: targetedBranch
      });

      categories.push(category);
    });

    await queryRunner.manager.upsert(FinancialCategory, categories, { conflictPaths: ['id'] });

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
