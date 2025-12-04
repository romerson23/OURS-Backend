import dataSource from '@src/db/data-source';
import { Role } from '@src/db/entities/role.entity';
import ResponseError from '@src/error';

const roleRepository = dataSource.getRepository(Role).extend({
  async getById(id: number) {
    if (!id || Number.isNaN(id)) throw new ResponseError(404, 'Role is not found');
    const role = await this.findOne({
      where: {
        id: id
      },
      relations: {
        roles_permissions: {
          permission: true
        }
      }
    });

    if (!role) throw new ResponseError(404, 'Role is not found');

    return role;
  }
});

export default roleRepository;
