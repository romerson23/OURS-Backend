export const ESBAccountCodes = ['OFB', 'OBH', 'AMAOF', '36OF', 'ODFM'] as const;

export type AccountCode = (typeof ESBAccountCodes)[number];

export type ESBAccount = {
  code: AccountCode;
  username: string;
  password: string;
  apiKey: string;
};
