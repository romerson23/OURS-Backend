export const authorityTypes = ['full', 'limited'] as const;

export type AuthorityType = (typeof authorityTypes)[number];

export type TReportReceiver = {
  email: string;
  authority_type: AuthorityType;
};
