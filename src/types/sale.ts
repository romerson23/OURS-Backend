export const PaymentStatusTypes = ['pending', 'complete'] as const;

export type PaymentStatus = (typeof PaymentStatusTypes)[number];

export type TSale = {
  reference_number: string;
  customer: string;
  date: Date;
  payment_status: PaymentStatus;
};
