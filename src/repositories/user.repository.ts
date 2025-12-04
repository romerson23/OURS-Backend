import dataSource from '@src/db/data-source';
import { User } from '@src/db/entities/user.entity';
import ResponseError from '@src/error';

const userRepository = dataSource.getRepository(User).extend({
  async getByEmail(email: string) {
    if (!email) throw new ResponseError(404, 'User is not found');
    const user = await this.findOne({
      where: {
        email
      },
      relations: {
        users_roles: {
          role: {
            roles_permissions: {
              permission: true
            }
          }
        }
      }
    });

    if (!user) throw new ResponseError(404, 'User is not found');

    return user;
  }
});

export default userRepository;
