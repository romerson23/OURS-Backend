import type { Request } from 'express';
import { z } from 'zod';
import { type DayOfWeek, daysOfWeek } from '../types/index';
import { useValidator } from '@src/utils/validator';
import ResponseError from '@src/error';
import dataSource from '@src/db/data-source';
import { DailyEvent } from '@src/db/entities/daily_event.entity';
import { buildPaginationParams } from '@src/utils/pagination';
import branchRepository from '@src/repositories/branch.repository';
import dailyEventRepository from '@src/repositories/daily-event.repository';

const storeValidation = z.object({
  name: z.string().trim().min(1, 'Is required'),
  day_name: z.enum(daysOfWeek as [(typeof daysOfWeek)[number], ...typeof daysOfWeek], {
    message: 'Is not valid'
  }),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const updateValidation = z.object({
  name: z.string().trim().min(1, 'Is required').optional(),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

type StoreValidation = z.infer<typeof storeValidation>;
type UpdateValidation = z.infer<typeof updateValidation>;

async function create(req: Request) {
  const parsedBody = useValidator<StoreValidation>({
    data: req.body,
    schema: storeValidation
  });

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);

  const existingEvent = await dailyEventRepository.findOne({
    where: {
      day_name: parsedBody?.day_name,
      branch: {
        id: branch.id
      }
    }
  });

  if (existingEvent) throw new ResponseError(400, 'Event already set on that day');

  const dailyEvent = new DailyEvent();
  dailyEvent.name = parsedBody?.name as string;
  dailyEvent.day_name = parsedBody?.day_name as DayOfWeek;
  dailyEvent.branch = branch;
  const result = await dailyEventRepository.save(dailyEvent);

  const data = {
    name: result.name,
    day_name: result.day_name,
    created_at: result.created_at,
    updated_at: result.updated_at,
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

  const rawDailyEventRows = await dailyEventRepository
    .createQueryBuilder('daily_events')
    .subQuery()
    .createQueryBuilder()
    .from(DailyEvent, 'daily_events')
    .select('daily_events.id')
    .where('daily_events.branch_id = :branch_id', {
      branch_id: Number(branch_id ?? 0)
    })
    .getMany();

  const dailyEventIds = rawDailyEventRows.map((v) => v.id);

  const queryBuilder = dailyEventRepository
    .createQueryBuilder('daily_events')
    .select(['daily_events.id', 'daily_events.name', 'daily_events.day_name'])
    .leftJoinAndSelect('daily_events.branch', 'branches');

  if (dailyEventIds.length > 0) {
    queryBuilder.andWhere(
      'daily_events.id IN (:dailyEventIds) AND (daily_events.name LIKE :name OR daily_events.day_name LIKE :name) AND branches.id = :branch_id',
      {
        dailyEventIds,
        name: `%${search}%`,
        branch_id: Number(branch_id ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [dailyEvents, count] = await queryBuilder
    .orderBy(String(req.query.col ?? 'daily_events.id'), direction)
    .limit(limit)
    .offset(offset)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: dailyEvents.map((v) => ({
      id: v.id,
      name: v.name,
      day_name: v.day_name,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const dailyEvent = await dailyEventRepository.getByIdAndBranch(
    Number(req.params.id),
    Number(req.query.branch_id)
  );

  const data = {
    name: dailyEvent.name,
    day_name: dailyEvent.day_name,
    created_at: dailyEvent.created_at,
    updated_at: dailyEvent.updated_at,
    branch: {
      id: dailyEvent.branch.id,
      name: dailyEvent.branch.name
    }
  };

  return data;
}

async function update(req: Request) {
  const parsedBody = useValidator<UpdateValidation>({
    data: req.body,
    schema: updateValidation
  });

  const branch = await branchRepository.getById(parsedBody?.branch_id as number);
  const dailyEvent = await dailyEventRepository.getByIdAndBranch(Number(req.params.id), Number(branch.id));

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    dailyEvent.name = parsedBody?.name as string;
    dailyEvent.branch = branch;
    await queryRunner.manager.save(dailyEvent);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { event_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(event_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Event ID is not valid');

  await dailyEventRepository
    .createQueryBuilder('daily_events')
    .softDelete()
    .where(`daily_events.id IN (${validateIds.data})`)
    .execute();
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy
};
