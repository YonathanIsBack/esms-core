export const ServiceTransactionAction = Object.freeze({
  PAY: 'pay',
  GENERATE_INVOICE: 'generateInvoice',
  REGENERATE_INVOICE: 'regenerateInvoice',
  EDIT: 'edit',
  CANCEL: 'cancel',
});

export type ServiceTransactionActionValue =
  (typeof ServiceTransactionAction)[keyof typeof ServiceTransactionAction];
