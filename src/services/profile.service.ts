import { useValidator } from '@src/utils/validator';
import type { Request, Response } from 'express';
import { z } from 'zod';
import type { TUser } from '@src/types/user';
import userRepository from '@src/repositories/user.repository';

const updateValidation = z.object<Record<keyof Pick<TUser, 'username'>, any>>({
  username: z.string().trim().min(1, 'Is required').optional()
});

async function getProfile(res: Response) {
  const user = res.locals.session;

  const roles = user.users_roles.map((user_role) => ({
    id: user_role.role.id,
    name: user_role.role.role_name,
    permissions: user_role.role.roles_permissions.map((role_permission) => ({
      id: role_permission.permission.id,
      name: role_permission.permission.name
    }))
  }));

  const data = {
    id: user.id,
    username: user.username,
    email: user.email,
    roles
  };

  return data;
}

async function update(req: Request, res: Response) {
  const parsedBody = useValidator<Omit<TUser, 'password' | 'email'>>({
    data: req.body,
    schema: updateValidation
  });

  const user = res.locals.session;

  user.username = parsedBody?.username as string;
  await userRepository.save(user);
}

export default {
  getProfile,
  update
};
