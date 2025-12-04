export const PROMOTION_TYPES = ['flashsale', 'discount'] as const;
export const PROMOTION_STATUS = ['active', 'inactive'] as const;

export type PromotionType = (typeof PROMOTION_TYPES)[number];
export type PromotionStatus = (typeof PROMOTION_STATUS)[number];

export type TPromotion = {
  price: number;
  start_date: Date;
  end_date: Date;
  type: PromotionType;
  status: PromotionStatus;
};
