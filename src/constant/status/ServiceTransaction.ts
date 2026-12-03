export const ServiceTransactionStatus = Object.freeze({
  CREATED: 'CREATED',
  PAID: 'PAID',
});

export type ServiceTransactionStatusValue =
  (typeof ServiceTransactionStatus)[keyof typeof ServiceTransactionStatus];
