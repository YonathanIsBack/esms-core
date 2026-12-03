export const ServiceTransactionAction = Object.freeze({
  PAY: 'pay',
});

export type ServiceTransactionActionValue =
  (typeof ServiceTransactionAction)[keyof typeof ServiceTransactionAction];
