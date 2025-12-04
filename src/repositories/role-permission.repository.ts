import dataSource from '@src/db/data-source';
import { RolePermission } from '@src/db/entities/role_permission.entity';

const rolePermissionRepository = dataSource.getRepository(RolePermission).extend({});

export default rolePermissionRepository;
