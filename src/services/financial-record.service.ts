import dataSource from '@src/db/data-source';
import { FinancialRecord } from '@src/db/entities/financial_record.entity';
import ResponseError from '@src/error';
import { financialTransactionQueue } from '@src/queues/financial-transaction.queue';
import { type CustomRange, RepeatTypeOptions } from '@src/types/financial-record';
import { generateHumanText } from '@src/utils/date';
import { useDayjs } from '@src/utils/dayjs';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { RepeatableJob } from 'bullmq';
import type { Request } from 'express';
import { RRule } from 'rrule';
import { z } from 'zod';
import { abbreviationDaysOfWeek } from '@src/types/index';
import branchRepository from '@src/repositories/branch.repository';
import financialRecordRepository from '@src/repositories/financial-record.repository';
import financialCategoryRepository from '@src/repositories/financial-category.repository';

const customRangeValidation = z.object({
  interval: z.number({ message: 'Is not valid' }).min(1),
  end: z
    .object({
      type: z.enum(['never', 'on-date', 'after-occurrences'], { message: 'Is not valid' }),
      on_date: z.string().date().optional(),
      after_occurrences: z.number().min(1).optional()
    })
    .superRefine((values, ctx) => {
      if (values.type === 'on-date' && !values.on_date) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Is required',
          path: ['on_date']
        });
      }

      if (values.type === 'after-occurrences' && !values.after_occurrences) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Is required',
          path: ['after_occurrences']
        });
      }
    }),
  frequency: z
    .object({
      type: z.enum(['day', 'week', 'month', 'year'], { message: 'Is not valid' }),
      days_of_week: z
        .array(
          z.enum(
            abbreviationDaysOfWeek as [
              (typeof abbreviationDaysOfWeek)[number],
              ...typeof abbreviationDaysOfWeek
            ],
            {
              message: 'Is not valid'
            }
          ),
          {
            message: 'Is not valid'
          }
        )
        .optional(),
      monthly_on_day: z.number().min(1).max(31).optional()
    })
    .superRefine((values, ctx) => {
      if (values.type === 'week' && !values.days_of_week) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Is required',
          path: ['days_of_week']
        });
      }

      if (values.type === 'month' && !values.monthly_on_day) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Is required',
          path: ['monthly_on_day']
        });
      }
    })
});

const storeValidation = z
  .object({
    name: z.string().trim().min(1, 'Is required'),
    category_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
    repeat_type: z.enum(RepeatTypeOptions, { message: 'Is not valid' }).optional(),
    initial_amount: z.number().optional(),
    branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
    is_child: z.boolean().optional(),
    is_split: z.boolean().optional(),
    parent_id: z.number({ message: 'Is not valid' }).nullable().optional(),
    custom_range: customRangeValidation.optional()
  })
  .superRefine((values, ctx) => {
    if (values.is_child && !values.parent_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Is required',
        path: ['parent_id']
      });
    }

    if (values.repeat_type === 'custom' && !values.custom_range) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Is required',
        path: ['custom_range']
      });
    }
  });

const updateValidation = z
  .object({
    name: z.string().trim().min(1, 'Is required'),
    category_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
    repeat_type: z.enum(RepeatTypeOptions, { message: 'Is not valid' }).optional(),
    initial_amount: z.number().optional(),
    is_child: z.boolean().optional(),
    is_split: z.boolean().optional(),
    parent_id: z.number({ message: 'Is not valid' }).nullable().optional(),
    custom_range: customRangeValidation.optional()
  })
  .superRefine((values, ctx) => {
    if (values.is_child && !values.parent_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Is required',
        path: ['parent_id']
      });
    }

    if (values.repeat_type === 'custom' && !values.custom_range) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Is required',
        path: ['custom_range']
      });
    }
  });

const migrateBranchValidation = z.object({
  previous_branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required'),
  targeted_branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const generateJsonValidation = z
  .object({
    start_date: z.string().date(),
    end_date: z.string().date()
  })
  .refine((val) => useDayjs(val.end_date).isSameOrAfter(val.start_date), {
    path: ['start_date'],
    message: 'Start date must be less than or equal end date'
  });

type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;
type MigrateBranchValidation = z.infer<typeof migrateBranchValidation>;
type GenerateJsonValidation = z.infer<typeof generateJsonValidation>;

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);
  const category = await financialCategoryRepository.getById(parsedBody?.category_id as number);

  const financialRecord = new FinancialRecord();
  financialRecord.name = parsedBody?.name as string;
  financialRecord.financial_category = category;
  financialRecord.repeat_type = parsedBody?.repeat_type || 'no-repeat';
  financialRecord.initial_amount = parsedBody?.initial_amount || 0;
  financialRecord.branch = branch;
  financialRecord.is_child = Boolean(parsedBody?.is_child);
  financialRecord.custom_range = parsedBody?.custom_range as CustomRange;
  financialRecord.is_split = Boolean(parsedBody?.is_split);
  if (parsedBody?.is_child) {
    const parent = await financialRecordRepository.getParent(parsedBody?.parent_id as number);
    financialRecord.parent = parent;
  }

  const result = await financialRecordRepository.save(financialRecord);

  if (result.repeat_type === 'custom') {
    const humanText = generateHumanText(parsedBody?.custom_range as CustomRange);
    const rrule = RRule.fromText(humanText);
    const dt = useDayjs().toDate();

    const newRRule = new RRule({
      ...rrule.options,
      dtstart: new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate())),
      byhour: 0, // 00.00 AM in UTC+0 or 07.00 AM in Asia/Jakarta
      byminute: 0,
      bysecond: 0,
      tzid: 'Asia/Jakarta'
    });

    financialTransactionQueue.add(`expense-${result.id}`, result, {
      repeat: {
        pattern: newRRule.toString(),
        key: `expense-${result.id}`,
        tz: 'Asia/Jakarta'
      },
      removeOnComplete: true
    });
  }

  const data = {
    id: result.id,
    name: result.name,
    created_at: result.created_at,
    updated_at: result.updated_at
  };

  return data;
}

async function getList(req: Request) {
  const { page, limit, offset, direction, search } = buildPaginationParams(req);
  const { branch_id, type } = req.query;

  const limitedRecordRows = await financialRecordRepository
    .createQueryBuilder('financial_records')
    .subQuery()
    .createQueryBuilder()
    .from(FinancialRecord, 'financial_records')
    .select('financial_records.id')
    .where('financial_records.branch_id = :branch_id', {
      branch_id: Number(branch_id ?? 0)
    })
    .getMany();

  const recordIds = limitedRecordRows.map((v) => v.id);

  const queryBuilder = financialRecordRepository
    .createQueryBuilder('financial_records')
    .leftJoinAndSelect('financial_records.financial_category', 'financial_categories')
    .leftJoinAndSelect('financial_records.branch', 'branches');

  if (recordIds.length > 0) {
    queryBuilder.andWhere(
      'financial_records.id IN (:recordIds) AND (financial_records.name LIKE :name OR financial_categories.name LIKE :name) AND branches.id = :branch_id'.concat(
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

  const [financial_records, count] = await queryBuilder
    .limit(limit)
    .offset(offset)
    .orderBy(String(req.query.col ?? 'financial_records.id'), direction)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: financial_records.map((v) => ({
      id: v.id,
      name: v.name,
      category: v.financial_category.name,
      repeat_type: v.repeat_type,
      initial_amount: v.initial_amount,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const record = await financialRecordRepository.getById(Number(req.params.id));

  return record;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  if (Number(req.params.id) === parsedBody?.parent_id) {
    throw new ResponseError(400, 'Parent id cannot refer to oneself');
  }

  const record = await financialRecordRepository.getById(Number(req.params.id));
  const category = await financialCategoryRepository.getById(parsedBody?.category_id as number);

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    record.name = parsedBody?.name as string;
    record.financial_category = category;
    record.repeat_type = parsedBody?.repeat_type || 'no-repeat';
    record.initial_amount = parsedBody?.initial_amount || 0;
    record.is_child = Boolean(parsedBody?.is_child);
    record.parent = null as unknown as FinancialRecord;
    record.custom_range = null as unknown as undefined;
    record.is_split = Boolean(parsedBody?.is_split);

    if (parsedBody?.is_child) {
      const parent = await financialRecordRepository.getParent(parsedBody?.parent_id as number);
      record.parent = parent;
    }

    if (parsedBody?.custom_range) {
      record.custom_range = parsedBody?.custom_range as CustomRange;
    }

    await queryRunner.manager.save(record);

    const repeatableJobs = await financialTransactionQueue.getRepeatableJobs();
    const jobsToRemove = repeatableJobs.find((v) => v.name === `expense-${record.id}`);
    if (jobsToRemove) {
      await financialTransactionQueue.removeRepeatableByKey(jobsToRemove.key);
    }

    if (record.repeat_type === 'custom') {
      const humanText = generateHumanText(parsedBody?.custom_range as CustomRange);
      const rrule = RRule.fromText(humanText);
      const dt = useDayjs().toDate();

      const newRRule = new RRule({
        ...rrule.options,
        dtstart: new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate())),
        byhour: 0, // 00.00 AM in UTC+0 or 07.00 AM in Asia/Jakarta
        byminute: 0,
        bysecond: 0,
        tzid: 'Asia/Jakarta'
      });

      financialTransactionQueue.add(`expense-${record.id}`, record, {
        repeat: {
          pattern: newRRule.toString(),
          key: `expense-${record.id}`
        },
        removeOnComplete: true
      });
    }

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
  if (!validateIds.success) throw new ResponseError(400, 'Financial Record ID is not valid');

  await financialRecordRepository
    .createQueryBuilder('financial_records')
    .delete()
    .where(`financial_records.id IN (${validateIds.data})`)
    .execute();

  const repeatableJobs = await financialTransactionQueue.getRepeatableJobs();
  const jobsToRemove: RepeatableJob[] = [];
  validateIds.data.forEach((id) => {
    const job = repeatableJobs.find((v) => v.name === `expense-${id}`);
    if (job) jobsToRemove.push(job);
  });

  jobsToRemove.forEach((job) => {
    financialTransactionQueue.removeRepeatableByKey(job.key);
  });
}

async function getBasedList(req: Request) {
  const { page, limit, offset, direction, search } = buildPaginationParams(req);
  const { branch_id, category_id, type } = req.query;

  const limitedBaseRecordRows = await financialRecordRepository
    .createQueryBuilder('financial_records')
    .subQuery()
    .createQueryBuilder()
    .from(FinancialRecord, 'financial_records')
    .select('financial_records.id')
    .where(
      'financial_records.branch_id = :branch_id AND financial_records.financial_category_id = :category_id AND financial_records.parent_id IS NULL',
      {
        branch_id: Number(branch_id ?? 0),
        category_id: Number(category_id ?? 0)
      }
    )
    .getMany();

  const recordIds = limitedBaseRecordRows.map((v) => v.id);

  const queryBuilder = financialRecordRepository
    .createQueryBuilder('financial_records')
    .leftJoinAndSelect('financial_records.financial_category', 'financial_categories')
    .leftJoinAndSelect('financial_records.branch', 'branches');

  if (recordIds.length > 0) {
    queryBuilder.andWhere(
      'financial_records.id IN (:recordIds) AND (financial_records.name LIKE :name OR financial_categories.name LIKE :name) AND branches.id = :branch_id'.concat(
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

  const [financial_records, count] = await queryBuilder
    .limit(limit)
    .offset(offset)
    .orderBy(String(req.query.col ?? 'financial_records.id'), direction)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: financial_records.map((v) => ({
      id: v.id,
      name: v.name,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getListForExpense(req: Request) {
  const { page, limit, offset, direction, search } = buildPaginationParams(req);
  const { branch_id, type } = req.query;

  const limitedChildRecordRows = await financialRecordRepository
    .createQueryBuilder('financial_records')
    .subQuery()
    .createQueryBuilder()
    .from(FinancialRecord, 'financial_records')
    .leftJoinAndSelect('financial_records.parent', 'parent')
    .where('financial_records.branch_id = :branch_id AND financial_records.parent_id IS NOT NULL', {
      branch_id: Number(branch_id ?? 0)
    })
    .select(['financial_records', 'parent.id'])
    .getMany();

  const parentIds = limitedChildRecordRows.map((v) => v.parent.id);

  const limitedRecordRows = await financialRecordRepository
    .createQueryBuilder('financial_records')
    .subQuery()
    .createQueryBuilder()
    .from(FinancialRecord, 'financial_records')
    .where(
      `financial_records.branch_id = :branch_id ${parentIds.length > 0 ? 'AND (financial_records.parent_id IS NOT NULL OR (financial_records.id NOT IN (:parentIds) AND financial_records.parent_id IS NULL ))' : ''}`,
      {
        branch_id: Number(branch_id ?? 0),
        parentIds
      }
    )
    .select(['financial_records.id'])
    .getMany();

  const recordIds = limitedRecordRows.map((v) => v.id);

  const queryBuilder = financialRecordRepository
    .createQueryBuilder('financial_records')
    .leftJoinAndSelect('financial_records.financial_category', 'financial_categories')
    .leftJoinAndSelect('financial_records.branch', 'branches');

  if (recordIds.length > 0) {
    queryBuilder.andWhere(
      'financial_records.id IN (:recordIds) AND (financial_records.name LIKE :name OR financial_categories.name LIKE :name) AND branches.id = :branch_id'.concat(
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

  const [financial_records, count] = await queryBuilder
    .limit(limit)
    .offset(offset)
    .orderBy(String(req.query.col ?? 'financial_records.id'), direction)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: financial_records.map((v) => ({
      id: v.id,
      name: v.name,
      category: v.financial_category.name,
      repeat_type: v.repeat_type,
      initial_amount: v.initial_amount,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function exportRecord(req: Request) {
  const queryValidation = z.object({
    branch: z.coerce.number(),
    type: z.enum(['expense', 'income'], { message: 'Is not valid' })
  });

  type QueryValidation = z.infer<typeof queryValidation>;

  const parsedQuery = useValidator({
    data: req.query,
    schema: queryValidation
  }) as unknown as QueryValidation;

  const limitedRecordRows = await financialRecordRepository
    .createQueryBuilder('financial_records')
    .subQuery()
    .createQueryBuilder()
    .from(FinancialRecord, 'financial_records')
    .select('financial_records.id')
    .where('financial_records.branch_id = :branch_id', {
      branch_id: Number(parsedQuery.branch ?? 0)
    })
    .getMany();

  const recordIds = limitedRecordRows.map((v) => v.id);

  const queryBuilder = financialRecordRepository
    .createQueryBuilder('financial_records')
    .leftJoinAndSelect('financial_records.financial_category', 'financial_categories')
    .leftJoinAndSelect('financial_records.branch', 'branches');

  if (recordIds.length > 0) {
    queryBuilder.andWhere(
      'financial_records.id IN (:recordIds) AND branches.id = :branch_id'.concat(
        parsedQuery.type ? ' AND financial_categories.type = :type' : ''
      ),
      {
        recordIds,

        type: parsedQuery.type,
        branch_id: Number(parsedQuery.branch ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [financial_records, count] = await queryBuilder.cache(3000).getManyAndCount();

  const data = {
    total: count,
    rows: financial_records.map((v) => ({
      id: v.id,
      name: v.name,
      category: v.financial_category.name
    }))
  };

  return data;
}

async function migrateBranch(req: Request) {
  const parsedBody = useValidator<MigrateBranchValidation>({
    data: req.body,
    schema: migrateBranchValidation
  });

  const previousBranch = await branchRepository.getById(parsedBody.previous_branch_id);
  const targetedBranch = await branchRepository.getById(parsedBody.targeted_branch_id);

  const rows = await financialRecordRepository
    .createQueryBuilder('financial_records')
    .leftJoin('financial_records.branch', 'branches')
    .where('financial_records.branch_id = :previousBranchId', {
      previousBranchId: previousBranch.id
    })
    .cache(3000)
    .getMany();

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  try {
    const records: FinancialRecord[] = [];
    rows.forEach((rec) => {
      const record = financialRecordRepository.create({
        ...rec,
        branch: targetedBranch
      });
      records.push(record);
    });

    await queryRunner.manager.upsert(FinancialRecord, records, { conflictPaths: ['id'] });

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function generateJson(req: Request) {
  const parsedBody = useValidator<GenerateJsonValidation>({
    data: req.body,
    schema: generateJsonValidation
  });

  const branches = await branchRepository.find({
    relations: {
      financial_records: {
        financial_category: true
      }
    },
    order: {
      financial_records: {
        name: {
          direction: 'ASC'
        }
      }
    }
  });

  const mappedBranch = branches.reduce((prev: Record<string, any>, curr) => {
    const currentBranch = curr.id;

    prev[`${curr.name}-${curr.id}`] = {
      items: curr.financial_records.map((rec) => ({
        financial_record_id: rec.id,
        category_id: rec.financial_category.id,
        branch_id: currentBranch,
        record_name: rec.name,
        start_date: parsedBody.start_date,
        end_date: parsedBody.end_date,
        amount: 0
      }))
    };

    return prev;
  }, {});

  return mappedBranch;
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy,
  getBasedList,
  getListForExpense,
  exportRecord,
  migrateBranch,
  generateJson
};
