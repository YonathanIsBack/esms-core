import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  BaseService,
  PaginatedResult,
  PaginationOptions,
} from 'src/core/BaseService';
import { EntityNotFoundException } from 'src/core/exception/EntityNotFoundException';
import { InvoicePaymentStatus } from 'src/constant/status/InvoicePayment';
import { PaymentMethod } from 'src/paymentmethod/model/PaymentMethod.entity';
import { InvoicePayment } from './model/InvoicePayment.entity';

@Injectable()
export class InvoicePaymentService extends BaseService<InvoicePayment> {
  constructor(
    @InjectRepository(InvoicePayment) repository: Repository<InvoicePayment>,
  ) {
    super(InvoicePayment, repository, 'Invoice Payment');
  }

  async getAll(
    options: PaginationOptions = {},
    transaction?: EntityManager,
  ): Promise<PaginatedResult<InvoicePayment>> {
    return this.findAllPaginated(options, transaction);
  }

  protected override buildListRelations(): string[] {
    return ['serviceTransaction', 'paymentMethod'];
  }

  async findByCode(
    invoiceCode: string,
    transaction?: EntityManager,
  ): Promise<InvoicePayment> {
    const record = await this.getRepository(transaction).findOne({
      where: { invoiceCode },
      relations: { serviceTransaction: true, paymentMethod: true },
    });

    if (record == null) {
      throw new EntityNotFoundException('Invoice Payment');
    }

    return record;
  }

  async getAllByTransactionId(
    transactionId: number,
    transaction?: EntityManager,
  ): Promise<InvoicePayment[]> {
    return this.getRepository(transaction).find({
      where: { transactionId },
      relations: { paymentMethod: true, serviceTransaction: true },
      order: { dateGenerated: 'ASC', id: 'ASC' },
    });
  }

  async getGeneratedByTransactionId(
    transactionId: number,
    transaction?: EntityManager,
  ): Promise<InvoicePayment> {
    const record = await this.getRepository(transaction).findOne({
      where: {
        transactionId,
        status: InvoicePaymentStatus.GENERATED,
      },
      relations: { serviceTransaction: true, paymentMethod: true },
    });

    if (record == null) {
      throw new EntityNotFoundException('Generated Invoice Payment');
    }

    return record;
  }

  async create(
    transactionId: number,
    paymentMethod: PaymentMethod,
    transaction?: EntityManager,
  ): Promise<InvoicePayment> {
    return this.save(
      {
        invoiceCode: this.generateInvoiceCode(),
        transactionId,
        paymentMethodId: paymentMethod.id,
        dateGenerated: new Date(),
        paymentAmount: null,
        proofOfPayment: null,
        referenceCode: null,
        status: InvoicePaymentStatus.GENERATED,
      },
      transaction,
    );
  }

  async settle(
    invoicePaymentId: number,
    paymentAmount: number,
    proofOfPayment: Buffer | null,
    referenceCode: string | null,
    rowversion: number,
    transaction?: EntityManager,
  ): Promise<InvoicePayment> {
    return this.update(
      invoicePaymentId,
      {
        paymentAmount,
        proofOfPayment,
        referenceCode,
        status: InvoicePaymentStatus.PAID,
      },
      rowversion,
      'pay',
      transaction,
    );
  }

  async cancelByTransactionId(
    transactionId: number,
    transaction?: EntityManager,
  ): Promise<void> {
    const record = await this.getRepository(transaction).findOne({
      where: {
        transactionId,
        status: InvoicePaymentStatus.GENERATED,
      },
    });

    if (record == null) {
      return;
    }

    await this.update(
      record.id,
      { status: InvoicePaymentStatus.CANCELLED },
      record.rowversion,
      'cancel',
      transaction,
    );
  }

  protected override getReadableColumnName(columnName: string): string {
    const columnMapping: Record<string, string> = {
      invoiceCode: 'Invoice Code',
      transactionId: 'Service Transaction',
      paymentMethodId: 'Payment Method',
      dateGenerated: 'Date Generated',
      paymentAmount: 'Payment Amount',
      proofOfPayment: 'Proof of Payment',
      referenceCode: 'Reference Code',
      status: 'Status',
      rowversion: 'Rowversion',
    };

    return columnMapping[columnName] ?? columnName;
  }

  private generateInvoiceCode(): string {
    return `INV-${Date.now().toString()}`;
  }
}
