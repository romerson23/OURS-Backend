import { Branch } from '@src/db/entities/branch.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import userBranchRepository from '@src/repositories/user-branch.repository';
import type { TBranch } from '@src/types/branch';
import { ESBAccountCodes } from '@src/types/esb';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request, Response } from 'express';
import { z } from 'zod';

const storeValidation = z.object<Record<keyof Exclude<TBranch, 'esb_account_code'>, any>>({
  name: z.string().trim().min(1, 'Is required'),
  esb_branch_code: z.string().trim().min(1, 'Is required'),
  esb_branch_name: z.string().trim().min(1, 'Is required'),
  esb_account_code: z.enum(ESBAccountCodes, { message: 'Is not valid' }),
  latitude: z.string().regex(/^(\+|-)?(?:90(?:(?:\.0{1,7})?)|(?:[0-9]|[1-8][0-9])(?:(?:\.[0-9]{1,7})?))$/, {
    message: 'Latitude is invalid'
  }),
  longitude: z
    .string()
    .regex(/^(\+|-)?(?:180(?:(?:\.0{1,7})?)|(?:[0-9]|[1-9][0-9]|1[0-7][0-9])(?:(?:\.[0-9]{1,7})?))$/, {
      message: 'Longitude is invalid'
    })
});

async function store(req: Request) {
  const parsedBody = useValidator<TBranch>({
    data: req.body,
    schema: storeValidation
  });

  const existingESBBranch = await branchRepository.findOne({
    where: {
      esb_branch_code: parsedBody.esb_branch_code,
      esb_account_code: parsedBody.esb_account_code
    }
  });

  if (existingESBBranch) {
    throw new ResponseError(400, 'ESB Branch has been used');
  }

  const branch = new Branch();
  branch.name = parsedBody.name;
  branch.esb_branch_code = parsedBody.esb_branch_code;
  branch.esb_branch_name = parsedBody.esb_branch_name;
  branch.esb_account_code = parsedBody.esb_account_code;
  branch.latitude = parsedBody.latitude;
  branch.longitude = parsedBody.longitude;
  const result = await branchRepository.save(branch);

  const data = {
    id: result.id,
    name: result.name,
    created_at: result.created_at,
    updated_at: result.updated_at
  };

  return data;
}

async function getList(req: Request) {
  const { page, limit, offset, col, direction, search } = buildPaginationParams(req);

  const [branches, count] = await branchRepository
    .createQueryBuilder('branch')
    .where('branch.name LIKE :name', { name: `%${search}%` })
    .orderBy(col, direction)
    .limit(limit)
    .offset(offset)
    .cache(3000)
    .getManyAndCount();

  const data = {
    page,
    limit,
    total: count,
    rows: branches.map((v) => ({
      id: v.id,
      name: v.name,
      esb_branch_code: v.esb_branch_code,
      esb_branch_name: v.esb_branch_name,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return {
    data
  };
}

async function getDetail(req: Request) {
  const branch = await branchRepository.getById(Number(req.params?.id));

  return branch;
}

async function update(req: Request) {
  const parsedBody = useValidator<TBranch>({
    data: req.body,
    schema: storeValidation
  });

  const branch = await branchRepository.getById(Number(req.params?.id));

  const existingESBBranch = await branchRepository.findOne({
    where: {
      esb_branch_code: parsedBody.esb_branch_code,
      esb_account_code: parsedBody.esb_account_code
    }
  });

  if (existingESBBranch && branch.id !== existingESBBranch.id) {
    throw new ResponseError(400, 'ESB Branch has been used');
  }

  branch.name = parsedBody.name;
  branch.esb_branch_code = parsedBody.esb_branch_code;
  branch.esb_branch_name = parsedBody.esb_branch_name;
  branch.esb_account_code = parsedBody.esb_account_code;
  branch.latitude = parsedBody.latitude;
  branch.longitude = parsedBody.longitude;
  await branchRepository.save(branch);

  return true;
}

async function destroy(req: Request) {
  const { branch_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(branch_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Branch ID is not valid');

  await Promise.all([
    branchRepository
      .createQueryBuilder('branches')
      .softDelete()
      .where(`branches.id IN (${validateIds.data})`)
      .execute(),
    userBranchRepository
      .createQueryBuilder('users_branches')
      .delete()
      .where('users_branches.branch_id IN (:branches)', {
        branches: validateIds.data
      })
      .execute()
  ]);
}

async function getUserBranch(req: Request, res: Response) {
  const { page, limit, offset, col, direction, search } = buildPaginationParams(req);

  const user = res.locals.session;

  const queryBuilder = branchRepository.createQueryBuilder('branches');

  if (!user.is_super_admin) {
    queryBuilder.leftJoin('branches.users_branches', 'users_branches');
  }

  const [branches, count] = await queryBuilder
    .where(
      'branches.name LIKE :name '.concat(!user.is_super_admin ? 'AND users_branches.user_id = :user_id' : ''),
      {
        name: `%${search}%`,
        user_id: user.id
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
    rows: branches.map((v) => ({
      id: v.id,
      name: v.name,
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return {
    data
  };
}

export default {
  store,
  getList,
  getDetail,
  update,
  destroy,
  getUserBranch
};
