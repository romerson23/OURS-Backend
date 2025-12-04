import dataSource from '@src/db/data-source';
import { Permission } from '@src/db/entities/permission.entity';

const permissionRepository = dataSource.getRepository(Permission).extend({});

export default permissionRepository;
