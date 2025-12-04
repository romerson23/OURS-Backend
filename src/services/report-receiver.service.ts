import { EMAIL_REGEX } from '@src/constants';
import dataSource from '@src/db/data-source';
import { ReportReceiver } from '@src/db/entities/report_receiver.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import reportReceiverRepository from '@src/repositories/report-receiver.repository';
import { type AuthorityType, authorityTypes } from '@src/types/report-receiver';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

const storeValidation = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Is required')
    .refine((val) => EMAIL_REGEX.test(val), {
      message: 'Is not valid format'
    }),
  authority_type: z.enum(authorityTypes, { message: 'Is not valid' }),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
});

const updateValidation = z.object({
  authority_type: z.enum(authorityTypes, { message: 'Is not valid' }),
  branch_id: z.number({ message: 'Is not valid' }).min(1, 'Is required')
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

  const existingReceiver = await reportReceiverRepository.findOne({
    where: {
      email: parsedBody?.email,
      branch: {
        id: branch.id
      }
    }
  });

  if (existingReceiver) throw new ResponseError(400, 'Receiver already exists');

  const receiver = new ReportReceiver();
  receiver.email = parsedBody?.email as string;
  receiver.authority_type = parsedBody?.authority_type as AuthorityType;
  receiver.branch = branch;
  const result = await reportReceiverRepository.save(receiver);

  const data = {
    id: result.id,
    email: result.email,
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

  const rawReceiverRows = await reportReceiverRepository
    .createQueryBuilder('report_receivers')
    .subQuery()
    .createQueryBuilder()
    .from(ReportReceiver, 'report_receivers')
    .select('report_receivers.id')
    .where('report_receivers.branch_id = :branch_id', {
      branch_id: Number(branch_id ?? 0)
    })
    .getMany();

  const receiverIds = rawReceiverRows.map((v) => v.id);

  const queryBuilder = reportReceiverRepository
    .createQueryBuilder('report_receivers')
    .select(['report_receivers.id', 'report_receivers.email', 'report_receivers.authority_type'])
    .leftJoinAndSelect('report_receivers.branch', 'branches');

  if (receiverIds.length > 0) {
    queryBuilder.andWhere(
      'report_receivers.id IN (:receiverIds) AND report_receivers.email LIKE :email AND branches.id = :branch_id',
      {
        receiverIds,
        email: `%${search}%`,
        branch_id: Number(branch_id ?? 0)
      }
    );
  } else {
    queryBuilder.andWhere('1 = 0');
  }

  const [receivers, count] = await queryBuilder
    .orderBy(String(req.query.col ?? 'report_receivers.id'), direction)
    .limit(limit)
    .offset(offset)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: receivers.map((v) => ({
      id: v.id,
      email: v.email,
      authority_type: v.authority_type
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const receiver = await reportReceiverRepository.getByIdAndBranch(
    Number(req.params.id),
    Number(req.query.branch_id)
  );

  const data = {
    id: receiver.id,
    email: receiver.email,
    authority_type: receiver.authority_type,
    created_at: receiver.created_at,
    updated_at: receiver.updated_at,
    branch: {
      id: receiver.branch.id,
      name: receiver.branch.name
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
  const receiver = await reportReceiverRepository.getByIdAndBranch(Number(req.params.id), Number(branch.id));

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    receiver.branch = branch;
    receiver.authority_type = parsedBody?.authority_type as AuthorityType;
    await queryRunner.manager.save(receiver);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { receiver_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(receiver_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Receiver ID is not valid');

  await reportReceiverRepository
    .createQueryBuilder('report_receivers')
    .softDelete()
    .where(`report_receivers.id IN (${validateIds.data})`)
    .execute();
}

async function migrateBranch(req: Request) {
  const parsedBody = useValidator<MigrateBranchValidation>({
    data: req.body,
    schema: migrateBranchValidation
  });

  const previousBranch = await branchRepository.getById(parsedBody.previous_branch_id);
  const targetedBranch = await branchRepository.getById(parsedBody.targeted_branch_id);

  const rows = await reportReceiverRepository
    .createQueryBuilder('report_receivers')
    .leftJoin('report_receivers.branch', 'branches')
    .where('report_receivers.branch_id = :previousBranchId', {
      previousBranchId: previousBranch.id
    })
    .cache(3000)
    .getMany();

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  try {
    const receivers: ReportReceiver[] = [];
    rows.forEach((rec) => {
      const receiver = reportReceiverRepository.create({
        ...rec,
        branch: targetedBranch
      });
      receivers.push(receiver);
    });

    await queryRunner.manager.upsert(ReportReceiver, receivers, { conflictPaths: ['id'] });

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
