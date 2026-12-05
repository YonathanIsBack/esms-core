import { PaymentMethod } from './PaymentMethod.entity';

type PaymentMethodRequestBody = {
  method_name?: string;
  account_number?: string | null;
  account_holder_name?: string | null;
  methodName?: string;
  accountNumber?: string | null;
  accountHolderName?: string | null;
  rowversion?: number;
};

export class PaymentMethodDto {
  methodName: string;
  accountNumber: string | null;
  accountHolderName: string | null;
  rowversion: number;

  constructor(body: PaymentMethodRequestBody) {
    this.methodName = body.method_name ?? body.methodName ?? '';
    this.accountNumber = body.account_number ?? body.accountNumber ?? null;
    this.accountHolderName =
      body.account_holder_name ?? body.accountHolderName ?? null;
    this.rowversion = body.rowversion ?? 0;
  }

  createPaymentMethod(): PaymentMethod {
    const paymentMethod: PaymentMethod = new PaymentMethod();
    paymentMethod.methodName = this.methodName;
    paymentMethod.accountNumber = this.accountNumber;
    paymentMethod.accountHolderName = this.accountHolderName;

    return paymentMethod;
  }
}
