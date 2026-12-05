export const ServiceTransactionStatus = Object.freeze({
  CREATED: 'CREATED',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
});

export type ServiceTransactionStatusValue =
  (typeof ServiceTransactionStatus)[keyof typeof ServiceTransactionStatus];
