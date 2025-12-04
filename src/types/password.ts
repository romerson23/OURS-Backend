export type UpdatePassword = {
  old_password: string;
  new_password: string;
  confirmation_password: string;
};

export type ResetPassword = {
  password: string;
  confirmation_password: string;
};
