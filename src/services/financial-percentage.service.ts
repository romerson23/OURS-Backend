import dataSource from '@src/db/data-source';
import { FinancialPercentage } from '@src/db/entities/financial_percentage.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import financialCategoryRepository from '@src/repositories/financial-category.repository';
import financialPercentageRepository from '@src/repositories/financial-percentage.repository';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const storeValidation = z.object({
  name: z.string().trim().min(1, 'Is required'),
  category_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
  percentage: z.number().gte(0, 'Is not valid')
});

const updateValidation = z.object({
  name: z.string().trim().min(1, 'Is required').optional(),
  category_id: z.number({ message: 'Is not valid' }).min(1, 'Is required').optional(),
  percentage: z.number().gte(0, 'Is not valid').optional()
});

type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);
  const category = await financialCategoryRepository.getById(parsedBody?.category_id as number);

  const financialPercentage = new FinancialPercentage();
  financialPercentage.branch = branch;
  financialPercentage.financial_category = category;
  financialPercentage.name = parsedBody?.name as string;
  financialPercentage.percentage = parsedBody?.percentage as number;

  const savedData = await financialPercentageRepository.save(financialPercentage);

  return savedData;
}

async function getList(req: Request) {
  const { page, limit, offset, direction, search } = buildPaginationParams(req);
  const { branch_id } = req.query;

  const limitedRows = await financialPercentageRepository
    .createQueryBuilder('financial_percentages')
    .subQuery()
    .createQueryBuilder()
    .from(FinancialPercentage, 'financial_percentages')
    .select('financial_percentages.id')
    .where('financial_percentages.branch_id = :branch_id', {
      branch_id: Number(branch_id ?? 0)
    })
    .getMany();

  const percentageIds = limitedRows.map((v) => v.id);

  const queryBuilder = financialPercentageRepository
    .createQueryBuilder('financial_percentages')
    .leftJoinAndSelect('financial_percentages.financial_category', 'financial_categories')
    .leftJoinAndSelect('financial_percentages.branch', 'branches');

  if (percentageIds.length > 0) {
    queryBuilder.andWhere(
      'financial_percentages.id IN (:percentageIds) AND (financial_percentages.name LIKE :name OR financial_categories.name LIKE :name) AND branches.id = :branch_id',
      {
        percentageIds,
        name: `%${search}%`,
        branch_id: Number(branch_id ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [financial_percentages, count] = await queryBuilder
    .limit(limit)
    .offset(offset)
    .orderBy(String(req.query.col ?? 'financial_percentages.id'), direction)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: financial_percentages.map((v) => ({
      id: v.id,
      name: v.name,
      category: v.financial_category.name,
      percentage: Number(v.percentage)
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const row = await financialPercentageRepository.getById(Number(req.params.id));

  return {
    ...row,
    percentage: Number(row.percentage)
  };
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const percentage = await financialPercentageRepository.getById(Number(req.params.id));
  const category = await financialCategoryRepository.getById(parsedBody?.category_id as number);

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    percentage.name = parsedBody?.name as string;
    percentage.financial_category = category;
    percentage.percentage = parsedBody?.percentage as number;

    await queryRunner.manager.save(percentage);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { percentage_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(percentage_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Financial percentage ID is not valid');

  await financialPercentageRepository
    .createQueryBuilder('financial_percentages')
    .delete()
    .where(`financial_percentages.id IN (${validateIds.data})`)
    .execute();
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy
};
