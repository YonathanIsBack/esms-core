import { Customer } from './Customer.entity';

type CustomerRequestBody = {
  customer_name?: string;
  customer_phone?: string;
  customer_address?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  rowversion?: number;
};

export class CustomerDto {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  rowversion: number;

  constructor(body: CustomerRequestBody) {
    this.customerName = body.customer_name ?? body.customerName ?? '';
    this.customerPhone = body.customer_phone ?? body.customerPhone ?? '';
    this.customerAddress = body.customer_address ?? body.customerAddress ?? '';
    this.rowversion = body.rowversion ?? 0;
  }

  createCustomer(): Customer {
    const customer: Customer = new Customer();
    customer.customerName = this.customerName;
    customer.customerPhone = this.customerPhone;
    customer.customerAddress = this.customerAddress;

    return customer;
  }
}
