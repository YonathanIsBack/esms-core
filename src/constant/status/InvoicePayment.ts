export const InvoicePaymentStatus = Object.freeze({
  CREATED: 'CREATED',
  GENERATED: 'GENERATED',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
});

export type InvoicePaymentStatusValue =
  (typeof InvoicePaymentStatus)[keyof typeof InvoicePaymentStatus];
