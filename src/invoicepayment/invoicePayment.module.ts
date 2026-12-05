import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InvoicePaymentController } from './InvoicePaymentController';
import { InvoicePaymentService } from './InvoicePaymentService';
import { InvoicePayment } from './model/InvoicePayment.entity';

@Module({
  imports: [TypeOrmModule.forFeature([InvoicePayment])],
  controllers: [InvoicePaymentController],
  providers: [InvoicePaymentService],
  exports: [InvoicePaymentService],
})
export class InvoicePaymentModule {}
