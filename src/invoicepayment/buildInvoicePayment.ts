import { InvoicePayment } from './model/InvoicePayment.entity';

export function buildInvoicePayment(invoicePayment: InvoicePayment) {
  return {
    id: invoicePayment.id,
    rowversion: invoicePayment.rowversion,
    invoice_code: invoicePayment.invoiceCode,
    transaction_id: invoicePayment.transactionId,
    transaction_code: invoicePayment.serviceTransaction?.transactionCode,
    customer_id: invoicePayment.serviceTransaction?.customerId,
    total_payment: invoicePayment.serviceTransaction?.totalPayment,
    payment_method_id: invoicePayment.paymentMethodId,
    payment_method_name: invoicePayment.paymentMethod?.methodName,
    account_number: invoicePayment.paymentMethod?.accountNumber,
    account_holder_name: invoicePayment.paymentMethod?.accountHolderName,
    date_generated: invoicePayment.dateGenerated,
    payment_amount: invoicePayment.paymentAmount,
    reference_code: invoicePayment.referenceCode,
    status: invoicePayment.status,
    created_at: invoicePayment.createdAt,
    updated_at: invoicePayment.updatedAt,
  };
}
