import env from '@config/index';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { useValidator } from '@src/utils/validator';
import ResponseError from '@src/error';
import { useRedisClient } from '@src/utils/redis';
import { EMAIL_REGEX } from '@src/constants';
import userRepository from '@src/repositories/user.repository';

const loginValidation = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Is required')
    .refine((val) => EMAIL_REGEX.test(val), {
      message: 'Is not valid format'
    }),
  password: z.string().min(1, 'Is required'),
  remember_me: z.boolean().default(false)
});

type LoginSchema = z.infer<typeof loginValidation>;

async function login(req: Request) {
  const parsedBody = useValidator<LoginSchema>({
    data: req.body,
    schema: loginValidation
  });

  const user = await userRepository.findOne({
    where: {
      email: parsedBody?.email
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

  if (!user) throw new ResponseError(400, 'Email or password is not valid');

  const isValidCredentials = bcrypt.compareSync(parsedBody?.password as string, user.password);

  if (!isValidCredentials) throw new ResponseError(400, 'Email or password is not valid');

  const maxAge = 60000 * 60 * 24;
  const loggedInTime = Date.now();

  const token = jwt.sign({ user_id: user.id, logged_in_time: loggedInTime }, env.JWT_SECRET, {
    ...(!parsedBody?.remember_me && { expiresIn: maxAge / 1000 })
  });

  await useRedisClient.setData(
    `user-session:${user.id}:${loggedInTime}`,
    JSON.stringify(user),
    parsedBody?.remember_me ? undefined : maxAge / 1000
  );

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
    roles,
    token: {
      type: 'Bearer',
      value: token,
      maxAge: parsedBody?.remember_me ? null : maxAge
    }
  };

  return data;
}

async function getCurrentUser(res: Response) {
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

async function logout(res: Response) {
  const { session, loggedInTime } = res.locals;
  await useRedisClient.deleteData(`user-session:${session.id}:${loggedInTime}`);
  return true;
}

export default {
  login,
  getCurrentUser,
  logout
};
