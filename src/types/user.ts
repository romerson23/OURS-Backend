import { type Nullable } from '@src/types';

export type TUser = {
  username: string;
  email: string;
  password: string;
  reset_password_token: Nullable<string>;
  reset_password_sent_at: Nullable<Date>;
  is_super_admin: boolean;
};
