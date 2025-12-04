import type { ResetPassword, UpdatePassword } from '@src/types/password';
import { useValidator } from '@src/utils/validator';
import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import ResponseError from '@src/error';
import { z } from 'zod';
import { useMailer } from '@src/utils/mailer';
import env from '@config/index';
import { randomUUID } from 'node:crypto';
import { useDayjs } from '@src/utils/dayjs';
import { isEmptyString } from '@src/utils/helpers';
import { EMAIL_REGEX, PASSWORD_REGEX } from '@src/constants';
import userRepository from '@src/repositories/user.repository';

const updatePasswordValidation = (raw: any) => {
  return z.object<Record<keyof UpdatePassword, any>>({
    old_password: z
      .string()
      .trim()
      .min(8)
      .refine((val) => PASSWORD_REGEX.test(val), 'At least contain lower char, upper char & number'),
    new_password: z
      .string()
      .trim()
      .min(8)
      .refine((val) => PASSWORD_REGEX.test(val), 'At least contain lower char, upper char & number'),
    confirmation_password: z.string().refine((v) => raw.new_password === v, 'Is not equal with new password')
  });
};

const sendMailValidation = z.object<{ email: any }>({
  email: z
    .string()
    .trim()
    .min(1, 'Is required')
    .refine((val) => EMAIL_REGEX.test(val), {
      message: 'Is not valid format'
    })
});

const resetPasswordValidation = (raw: any) => {
  return z.object<Record<keyof ResetPassword, any>>({
    password: z
      .string()
      .trim()
      .min(8)
      .refine((val) => PASSWORD_REGEX.test(val), 'At least contain lower char, upper char & number'),
    confirmation_password: z.string().refine((v) => raw.password === v, 'Is not equal with new password')
  });
};

async function changePassword(req: Request, res: Response) {
  const parsedBody = useValidator<UpdatePassword>({
    data: req.body,
    schema: updatePasswordValidation(req.body)
  });

  const user = res.locals.session;
  const isCorrectPassword = bcrypt.compareSync(parsedBody?.old_password as string, user.password);

  if (!isCorrectPassword) {
    throw new ResponseError(400, 'Old password is not correct!');
  }

  const salt = await bcrypt.genSalt();
  const hashedPassword = await bcrypt.hash(parsedBody?.new_password as string, salt);
  user.password = hashedPassword;
  await userRepository.save(user);

  return true;
}

async function forgotPassword(req: Request) {
  const parsedBody = useValidator<{ email: string }>({
    data: req.body,
    schema: sendMailValidation
  });

  const token = randomUUID();

  const user = await userRepository.findOne({
    where: {
      email: parsedBody?.email
    }
  });

  if (!user) return false;

  user.reset_password_token = token;
  user.reset_password_sent_at = useDayjs.utc().local().toDate();
  const savedUser = await userRepository.save(user);

  useMailer({
    from: env.MAILER_USER,
    to: String(parsedBody?.email),
    subject: 'Reset Password Instruction',
    template: 'reset-password',
    context: {
      email: savedUser.email,
      token: token
    }
  });

  return true;
}

async function resetPassword(req: Request) {
  const token = String(req.query.token ?? '');

  const user = await userRepository.findOne({
    where: {
      reset_password_token: token
    }
  });

  if (isEmptyString(token) || !user) throw new ResponseError(400, 'Invalid token');

  const isValidToken = useDayjs
    .utc()
    .local()
    .isBefore(useDayjs(user.reset_password_sent_at).add(15, 'minute'));

  if (!isValidToken) throw new ResponseError(400, 'Token has been expired');

  const parsedBody = useValidator<ResetPassword>({
    data: req.body,
    schema: resetPasswordValidation(req.body)
  });

  const salt = await bcrypt.genSalt();
  const hashedPassword = await bcrypt.hash(parsedBody?.password as string, salt);
  user.password = hashedPassword;
  user.reset_password_token = null;
  user.reset_password_sent_at = null;
  await userRepository.save(user);

  return true;
}

export default {
  changePassword,
  forgotPassword,
  resetPassword
};
