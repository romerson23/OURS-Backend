import dataSource from '@src/db/data-source';
import { RolePermission } from '@src/db/entities/role_permission.entity';
import ResponseError from '@src/error';
import permissionRepository from '@src/repositories/permission.repository';
import rolePermissionRepository from '@src/repositories/role-permission.repository';
import roleRepository from '@src/repositories/role.repository';
import type { TRole } from '@src/types/role';
import { buildPaginationParams } from '@src/utils/pagination';
import { useValidator } from '@src/utils/validator';
import type { Request } from 'express';
import { z } from 'zod';

type StoreRole = TRole & {
  permissions: string[];
};

const storeValidation = z.object<Record<keyof StoreRole, any>>({
  name: z.string().trim().min(1, 'Is required'),
  permissions: z.array(z.string().trim().min(1, 'Is required')).min(1, 'Is not valid')
});

const updateValidation = z.object<Record<keyof StoreRole, any>>({
  name: z.string().trim().min(1, 'Is required').optional(),
  permissions: z.array(z.string().trim().min(1, 'Is required')).min(1, 'Is not valid')
});

async function getPermissions(names: string[]) {
  const permissions = await permissionRepository
    .createQueryBuilder('permissions')
    .where('permissions.name IN (:names)', { names })
    .getMany();

  if (permissions.length !== names.length) {
    throw new ResponseError(400, 'Permission is not valid');
  }

  return permissions;
}

async function create(req: Request) {
  const parsedBody = useValidator<StoreRole>({
    data: req.body,
    schema: storeValidation
  });

  const existingRole = await roleRepository.findOne({
    where: {
      role_name: parsedBody?.name
    }
  });

  if (existingRole) throw new ResponseError(400, 'Role name already used');

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const permissions = await getPermissions(parsedBody?.permissions as string[]);

    const role = roleRepository.create({
      role_name: parsedBody?.name
    });
    const savedRole = await roleRepository.save(role);

    const rolePermissions: Pick<RolePermission, 'role' | 'permission'>[] = [];
    permissions.forEach((permission) => {
      const role_permission = new RolePermission();
      role_permission.role = savedRole;
      role_permission.permission = permission;
      rolePermissions.push(role_permission);
    });

    await rolePermissionRepository.save(rolePermissions);

    await queryRunner.commitTransaction();

    return savedRole;
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function getList(req: Request) {
  const { page, limit, offset, col, direction, search } = buildPaginationParams(req);

  const count = await roleRepository.count();

  const roles = await roleRepository
    .createQueryBuilder('roles')
    .select([
      'roles.id as id',
      'roles.role_name as name',
      'roles.created_at as created_at',
      'roles.updated_at as updated_at'
    ])
    .addSelect('GROUP_CONCAT(permissions.name ORDER BY permissions.name SEPARATOR ",") AS permissions')
    .leftJoin('roles.roles_permissions', 'roles_permissions')
    .leftJoin('roles_permissions.permission', 'permissions')
    .where('roles.role_name LIKE :name', {
      name: `%${search}%`
    })
    .groupBy('roles.id')
    .addGroupBy('roles.role_name')
    .addGroupBy('roles.created_at')
    .addGroupBy('roles.updated_at')
    .orderBy('roles.' + col, direction)
    .limit(limit)
    .offset(offset)
    .cache(3000)
    .getRawMany();

  const data = {
    page,
    limit,
    total: count,
    rows: roles.map((v) => ({
      id: v.id,
      name: v.name,
      permissions: v?.permissions ? String(v.permissions).split(',') : [],
      created_at: v.created_at,
      updated_at: v.updated_at
    }))
  };

  return data;
}

async function getDetail(req: Request) {
  const id = parseInt(req.params.id, 10);
  const role = await roleRepository.getById(id);

  const permissions = role.roles_permissions.map((role_permission) => ({
    id: role_permission.permission.id,
    name: role_permission.permission.name
  }));

  const data = {
    id: role.id,
    name: role.role_name,
    permissions
  };

  return data;
}

async function update(req: Request) {
  const parsedBody = useValidator<StoreRole>({
    data: req.body,
    schema: updateValidation
  });

  const id = parseInt(req.params.id, 10) || 0;
  const role = await roleRepository.getById(id);

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const permissions = await getPermissions(parsedBody?.permissions as string[]);

    role.role_name = parsedBody?.name as string;
    const savedRole = await roleRepository.save(role);

    const existingRolePermission = await rolePermissionRepository
      .createQueryBuilder('roles_permissions')
      .where('roles_permissions.role_id = :role_id', {
        role_id: role.id
      })
      .leftJoinAndSelect('roles_permissions.role', 'roles')
      .leftJoinAndSelect('roles_permissions.permission', 'permissions')
      .getMany();

    const existingPermission = existingRolePermission.map((role_permission) => role_permission.permission.id);

    const rolePermissions: Pick<RolePermission, 'role' | 'permission'>[] = [];
    permissions.forEach((permission) => {
      if (existingPermission.indexOf(permission.id) === -1) {
        const role_permission = new RolePermission();
        role_permission.role = savedRole;
        role_permission.permission = permission;
        rolePermissions.push(role_permission);
      }
    });

    const rolePermissionToDelete = existingPermission.filter(
      (v) => permissions.map((permission) => permission.id).indexOf(v) === -1
    );

    if (rolePermissionToDelete.length > 0) {
      await rolePermissionRepository
        .createQueryBuilder('roles_permissions')
        .delete()
        .where('roles_permissions.permission_id IN (:deleteIds) AND roles_permissions.role_id = :savedId', {
          deleteIds: rolePermissionToDelete,
          savedId: savedRole.id
        })
        .execute();
    }

    await rolePermissionRepository.save(rolePermissions);

    await queryRunner.commitTransaction();
  } catch (err: any) {
    await queryRunner.rollbackTransaction();
    throw new ResponseError(400, err.message);
  } finally {
    await queryRunner.release();
  }
}

async function destroy(req: Request) {
  const { role_ids } = req.body;
  const validateIds = z.array(z.number()).min(1).safeParse(role_ids);
  if (!validateIds.success) throw new ResponseError(400, 'Role ID is not valid');

  await roleRepository
    .createQueryBuilder('roles')
    .delete()
    .where(`roles.id IN (${validateIds.data})`)
    .execute();
}

export default {
  create,
  getList,
  getDetail,
  update,
  destroy
};
