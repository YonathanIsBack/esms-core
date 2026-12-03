import dayjs from 'dayjs';
import { ServiceTransaction } from 'src/servicetransaction/model/ServiceTransaction.entity';
import { ServiceTransactionDtl } from 'src/servicetransaction/model/ServiceTransactionDtl.entity';
import CurrencyUtil from './CurrencyUtil';

const INVOICE_DATE_FORMAT = 'DD-MM-YYYY';

export default class PlainInvoiceUtil {
  static buildPlainInvoice(transaction: ServiceTransaction): string {
    const details = transaction.serviceTransactionDtls ?? [];
    const total = details.reduce(
      (sum: number, detail: ServiceTransactionDtl) =>
        Number(detail.price ?? 0) + sum,
      0,
    );

    return [
      this.getHeader(),
      this.getCustomerName(transaction.customer?.customerName),
      this.getTransactionDate(transaction.transactionDate),
      this.getTransactionUid(transaction.transactionCode),
      details
        .map((detail: ServiceTransactionDtl) =>
          this.getTransactionDetail(detail),
        )
        .join('\n'),
      '-------------------',
      'Total:',
      CurrencyUtil.formatCurrency(total),
      'Thank you for using our services',
      'Best Regards',
      '',
      '',
      '',
      'Signed Here',
      'Yonathan',
    ].join('\n\n');
  }

  static getHeader(): string {
    return 'Yonathan Co.';
  }

  static getCustomerName(customerName: string | undefined): string {
    return `Customer Name:\n${customerName ?? ''}`;
  }

  static getTransactionDate(transactionDate: Date): string {
    return `Transaction Date:\n${dayjs(transactionDate).format(INVOICE_DATE_FORMAT)}`;
  }

  static getTransactionUid(transactionCode: string): string {
    return `Transaction UID:\n${transactionCode}`;
  }

  static getTransactionDetail(detail: ServiceTransactionDtl): string {
    return `1x\n${detail.itemName}\n${detail.solution ?? ''}\nPrice: ${CurrencyUtil.formatCurrency(detail.price ?? 0)}`;
  }
}
