export const InvoicePaymentAction = Object.freeze({
  CANCEL: 'cancel',
});

export type InvoicePaymentActionValue =
  (typeof InvoicePaymentAction)[keyof typeof InvoicePaymentAction];
