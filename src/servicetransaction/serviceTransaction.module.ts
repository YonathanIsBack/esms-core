import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomerModule } from 'src/customer/customer.module';
import { InvoicePaymentModule } from 'src/invoicepayment/invoicePayment.module';
import { PaymentMethodModule } from 'src/paymentmethod/paymentMethod.module';
import { ServiceTransactionController } from './ServiceTransactionController';
import { ServiceTransactionDtlService } from './ServiceTransactionDtlService';
import { ServiceTransactionService } from './ServiceTransactionService';
import { ServiceTransaction } from './model/ServiceTransaction.entity';
import { ServiceTransactionDtl } from './model/ServiceTransactionDtl.entity';
import { ServiceTransactionDtlPhoto } from './model/ServiceTransactionDtlPhoto.entity';

@Module({
  imports: [
    CustomerModule,
    InvoicePaymentModule,
    PaymentMethodModule,
    TypeOrmModule.forFeature([
      ServiceTransaction,
      ServiceTransactionDtl,
      ServiceTransactionDtlPhoto,
    ]),
  ],
  controllers: [ServiceTransactionController],
  providers: [ServiceTransactionService, ServiceTransactionDtlService],
  exports: [ServiceTransactionService],
})
export class ServiceTransactionModule {}
