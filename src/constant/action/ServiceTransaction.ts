export const ServiceTransactionAction = Object.freeze({
  PAY: 'pay',
  EDIT: 'edit',
});

export type ServiceTransactionActionValue =
  (typeof ServiceTransactionAction)[keyof typeof ServiceTransactionAction];
