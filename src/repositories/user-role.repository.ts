import dataSource from '@src/db/data-source';
import { UserRole } from '@src/db/entities/user_role.entity';

const userRoleRepository = dataSource.getRepository(UserRole).extend({});

export default userRoleRepository;
