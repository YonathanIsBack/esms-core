export const ServiceTransactionStatus = Object.freeze({
  CREATED: 'CREATED',
  WAITING_FOR_PAYMENT: 'WAITING_FOR_PAYMENT',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
});

export type ServiceTransactionStatusValue =
  (typeof ServiceTransactionStatus)[keyof typeof ServiceTransactionStatus];
