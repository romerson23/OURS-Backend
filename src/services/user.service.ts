import env from '@config/index';
import { EMAIL_REGEX } from '@src/constants';
import dataSource from '@src/db/data-source';
import type { User } from '@src/db/entities/user.entity';
import { UserBranch } from '@src/db/entities/user_branch.entity';
import { UserRole } from '@src/db/entities/user_role.entity';
import ResponseError from '@src/error';
import branchRepository from '@src/repositories/branch.repository';
import roleRepository from '@src/repositories/role.repository';
import userBranchRepository from '@src/repositories/user-branch.repository';
import userRoleRepository from '@src/repositories/user-role.repository';
import userRepository from '@src/repositories/user.repository';
import type { TUser } from '@src/types/user';
import { generateRandomString, omit } from '@src/utils/helpers';
import { useMailer } from '@src/utils/mailer';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

type StoreUser = Pick<TUser, 'email' | 'username'> & {
  roles: string[];
  branches: number[];
};

const storeValidation = z.object<Record<keyof StoreUser, any>>({
  email: z
    .string()
    .trim()
    .min(1, 'Is required')
    .refine((val) => EMAIL_REGEX.test(val), {
      message: 'Is not valid format'
    }),
  username: z.string().trim().min(1, 'Is required'),
  roles: z.array(z.string().trim().min(1, 'Is required')).min(1, 'Is required'),
  branches: z.array(z.number().min(1, 'Is required')).min(1, 'Is required')
});

const updateValidation = z.object<Record<keyof Omit<StoreUser, 'email'>, any>>({
  username: z.string().trim().min(1, 'Is required').optional(),
  roles: z.array(z.string().trim().min(1, 'Is required')).min(1, 'Is required'),
  branches: z.array(z.number().min(1, 'Is required')).min(1, 'Is required')
});

async function getUser(id: number) {
  const user = await userRepository.findOne({
    where: {
      id: id
    },
    relations: {
      users_roles: {
        role: {
          roles_permissions: {
            permission: true
          }
        }
      },
      users_branches: {
        branch: true
      }
    }
  });

  if (!user) throw new ResponseError(404, 'User is not found');

  return user;
}

async function getRoles(names: string[]) {
  const roles = await roleRepository
    .createQueryBuilder('roles')
    .where('roles.role_name IN (:names)', { names })
    .getMany();

  if (roles.length !== names.length) {
    throw new ResponseError(400, 'Role is not found');
  }

  return roles;
}

async function getBranches(ids: number[]) {
  const branches = await branchRepository
    .createQueryBuilder('branches')
    .where('branches.id IN (:ids)', { ids })
    .getMany();

  if (branches.length !== ids.length) {
    throw new ResponseError(400, 'Branch is not found');
  }

  return branches;
}

async function create(req: Request) {
  const parsedBody = useValidator<StoreUser>({
    data: req.body,
    schema: storeValidation
  });

  const existingUser = await userRepository.findOne({
    where: {
      email: parsedBody?.email
    }
  });

  if (existingUser) throw new ResponseError(400, 'Email already registered');

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const roles = await getRoles(parsedBody?.roles as string[]);
    const branches = await getBranches(parsedBody?.branches as number[]);

    const randomPassword = generateRandomString(8);

    const user = userRepository.create({
      email: parsedBody?.email,
      password: randomPassword,
      username: parsedBody?.username
    });

    const savedUser = await queryRunner.manager.save(user);

    const userRoles: Pick<UserRole, 'user' | 'role'>[] = [];
    roles.forEach((role) => {
      const user_role = new UserRole();
      user_role.user = savedUser;
      user_role.role = role;
      userRoles.push(user_role);
    });

    const userBranches: Pick<UserBranch, 'user' | 'branch'>[] = [];
    branches.forEach((branch) => {
      const user_branch = new UserBranch();
      user_branch.user = savedUser;
      user_branch.branch = branch;
      userBranches.push(user_branch);
    });

    await queryRunner.manager.save(userRoles);
    await queryRunner.manager.save(userBranches);

    await queryRunner.commitTransaction();

    useMailer({
      from: env.MAILER_USER,
      to: String(user.email),
      subject: 'Welcome to OURS BALI',
      template: 'send-credential',
      context: {
        email: user.email,
        username: user.username,
        password: randomPassword
      }
    });

    return omit(savedUser, ['password', 'reset_password_token', 'reset_password_sent_at']);
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function getList(req: Request) {
  const { page, limit, offset, col, direction, search } = buildPaginationParams(req);

  const userIdsQuery = userRepository
    .createQueryBuilder('users')
    .select('users.id', 'id')
    .where('users.username LIKE :search OR users.email LIKE :search', { search: `%${search}%` })
    .orderBy(`users.${col}`, direction)
    .limit(limit)
    .offset(offset);

  const userIdsResult = await userIdsQuery.getRawMany<User>();
  const userIds = userIdsResult.map((row) => row.id);

  const users = await userRepository
    .createQueryBuilder('users')
    .leftJoinAndSelect('users.users_roles', 'users_roles')
    .leftJoinAndSelect('users_roles.role', 'roles')
    .leftJoinAndSelect('users.users_branches', 'users_branches')
    .leftJoinAndSelect('users_branches.branch', 'branches')
    .whereInIds(userIds)
    .orderBy(`users.${col}`, direction)
    .getMany();

  const total = await userRepository
    .createQueryBuilder('users')
    .where('users.username LIKE :search OR users.email LIKE :search', { search: `%${search}%` })
    .getCount();

  const data = {
    page,
    limit,
    total,
    rows: users.map((v) => ({
      id: v.id,
      email: v.email,
      username: v.username,
      roles: v.users_roles.map((v) => v.role.role_name),
      branches: v.users_branches.map((v) => v.branch.name),
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const id = parseInt(req.params.id, 10);
  const user = await getUser(id);

  const roles = user.users_roles.map((user_role) => ({
    id: user_role.role.id,
    name: user_role.role.role_name
  }));

  const branches = user.users_branches.map((user_branch) => ({
    id: user_branch.branch.id,
    name: user_branch.branch.name
  }));

  const data = {
    id: user.id,
    email: user.email,
    username: user.username,
    roles,
    branches
  };

  return data;
}

async function update(req: Request) {
  const parsedBody = useValidator<Omit<StoreUser, 'email'>>({
    data: req.body,
    schema: updateValidation
  });

  const id = parseInt(req.params.id, 10);
  const user = await getUser(id);

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const roles = await getRoles(parsedBody?.roles as string[]);
    const branches = await getBranches(parsedBody?.branches as number[]);

    user.username = parsedBody?.username as string;
    const savedUser = await queryRunner.manager.save(user);

    const existingUserRole = await userRoleRepository
      .createQueryBuilder('users_roles')
      .where('users_roles.user_id = :user_id', {
        user_id: user.id
      })
      .leftJoinAndSelect('users_roles.user', 'users')
      .leftJoinAndSelect('users_roles.role', 'roles')
      .getMany();

    const existingUserBranch = await userBranchRepository
      .createQueryBuilder('users_branches')
      .where('users_branches.user_id = :user_id', {
        user_id: user.id
      })
      .leftJoinAndSelect('users_branches.user', 'users')
      .leftJoinAndSelect('users_branches.branch', 'branches')
      .getMany();

    const existingRoles = existingUserRole.map((user_role) => user_role.role.id);
    const existingBranches = existingUserBranch.map((user_branch) => user_branch.branch.id);

    const userRoles: Pick<UserRole, 'user' | 'role'>[] = [];
    roles.forEach((role) => {
      if (existingRoles.indexOf(role.id) === -1) {
        const user_role = new UserRole();
        user_role.user = savedUser;
        user_role.role = role;
        userRoles.push(user_role);
      }
    });

    const userBranches: Pick<UserBranch, 'user' | 'branch'>[] = [];
    branches.forEach((branch) => {
      if (existingBranches.indexOf(branch.id) === -1) {
        const user_branch = new UserBranch();
        user_branch.user = savedUser;
        user_branch.branch = branch;
        userBranches.push(user_branch);
      }
    });

    const userBranchesToDelete = existingBranches.filter(
      (v) => branches.map((branch) => branch.id).indexOf(v) === -1
    );
    if (userBranchesToDelete.length > 0) {
      await userBranchRepository
        .createQueryBuilder('users_branches')
        .delete()
        .where('users_branches.branch_id IN (:deleteIds) AND users_branches.user_id = :savedId', {
          deleteIds: userBranchesToDelete,
          savedId: savedUser.id
        })
        .execute();
    }

    const userRolesToDelete = existingRoles.filter((v) => roles.map((role) => role.id).indexOf(v) === -1);
    if (userRolesToDelete.length > 0) {
      await userRoleRepository
        .createQueryBuilder('users_roles')
        .delete()
        .where('users_roles.role_id IN (:deleteIds) AND users_roles.user_id = :savedId', {
          deleteIds: userRolesToDelete,
          savedId: savedUser.id
        })
        .execute();
    }

    await queryRunner.manager.save(userRoles);
    await queryRunner.manager.save(userBranches);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { user_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(user_ids);
  if (!validateIds.success) throw new ResponseError(400, 'User ID is not valid');

  const [superAdmin, count] = await userRepository
    .createQueryBuilder('users')
    .where('users.id IN (:ids) AND users.is_super_admin = true', { ids: validateIds.data })
    .getManyAndCount();

  if (superAdmin.length > 0 && count <= 1) {
    throw new ResponseError(400, 'Unable to delete last super admin');
  }

  await userRepository
    .createQueryBuilder('users')
    .softDelete()
    .where(`users.id IN (${validateIds.data})`)
    .execute();
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy
};
