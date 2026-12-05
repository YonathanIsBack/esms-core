export const ServiceTransactionAction = Object.freeze({
  PAY: 'pay',
  EDIT: 'edit',
  CANCEL: 'cancel',
});

export type ServiceTransactionActionValue =
  (typeof ServiceTransactionAction)[keyof typeof ServiceTransactionAction];
