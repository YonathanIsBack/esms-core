export const MODEL_NAMES: Record<string, string> = {
  customer_tbl: 'Customer',
  payment_method_tbl: 'Payment Method',
  invoice_payment_tbl: 'Invoice Payment',
  service_transaction_tbl: 'Service Transaction',
  service_transaction_dtl_tbl: 'Service Transaction Detail',
  service_transaction_dtl_photo_tbl: 'Service Transaction Detail Photo',
  user_tbl: 'User',
};

export function getModelName(tableName: string): string {
  return MODEL_NAMES[tableName] ?? tableName;
}
