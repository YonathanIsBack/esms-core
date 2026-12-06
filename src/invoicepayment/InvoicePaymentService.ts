import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  BaseService,
  Operation,
  PaginatedResult,
  PaginationOptions,
  compareRowVersion,
} from 'src/core/BaseService';
import { EntityNotFoundException } from 'src/core/exception/EntityNotFoundException';
import { NoOperationFoundException } from 'src/core/exception/NoOperationFoundException';
import { OperationConditionUnsatisfiedException } from 'src/core/exception/OperationConditionUnsatisfiedException';
import { InvoicePaymentAction } from 'src/constant/action/InvoicePayment';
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

  async getOperationsByCode(
    invoiceCode: string,
    transaction?: EntityManager,
  ): Promise<Operation[]> {
    return await this.buildOperations(
      await this.findByCode(invoiceCode, transaction),
    );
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

  async operation(
    invoiceCode: string,
    operationName: string,
    additionalInformation: Record<string, unknown>,
    transaction?: EntityManager,
  ): Promise<void> {
    const record = await this.findByCode(invoiceCode, transaction);
    const availableOperations = await this.buildOperations(record);

    if (
      !availableOperations.some(
        (operation) => operation.operationName === operationName,
      )
    ) {
      throw new NoOperationFoundException(operationName);
    }

    compareRowVersion(
      record.rowversion,
      additionalInformation.rowversion as number,
    );

    switch (operationName) {
      case InvoicePaymentAction.CANCEL:
        await this.cancel(record, transaction);
        return;
      default:
        throw new NoOperationFoundException(operationName);
    }
  }

  async getGeneratedByTransactionId(
    transactionId: number,
    transaction?: EntityManager,
  ): Promise<InvoicePayment> {
    const record = await this.getGeneratedByTransactionIdOrNull(
      transactionId,
      transaction,
    );

    if (record == null) {
      throw new EntityNotFoundException('Generated Invoice Payment');
    }

    return record;
  }

  async hasGeneratedInvoice(
    transactionId: number,
    transaction?: EntityManager,
  ): Promise<boolean> {
    const record = await this.getGeneratedByTransactionIdOrNull(
      transactionId,
      transaction,
    );

    return record != null;
  }

  private async getGeneratedByTransactionIdOrNull(
    transactionId: number,
    transaction?: EntityManager,
  ): Promise<InvoicePayment | null> {
    return this.getRepository(transaction).findOne({
      where: {
        transactionId,
        status: InvoicePaymentStatus.GENERATED,
      },
      relations: { serviceTransaction: true, paymentMethod: true },
    });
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
    const record = await this.getGeneratedByTransactionIdOrNull(
      transactionId,
      transaction,
    );

    if (record == null) {
      return;
    }

    await this.markCancelled(record, transaction);
  }

  protected override buildOperations(record: InvoicePayment): Operation[] {
    if (record.status !== InvoicePaymentStatus.GENERATED) {
      return [];
    }

    return [
      { operationName: InvoicePaymentAction.CANCEL, displayName: 'Cancel' },
    ];
  }

  private async cancel(
    record: InvoicePayment,
    transaction?: EntityManager,
  ): Promise<void> {
    if (record.status !== InvoicePaymentStatus.GENERATED) {
      throw new OperationConditionUnsatisfiedException(
        'Invoice status is not GENERATED',
      );
    }

    await this.markCancelled(record, transaction);
  }

  private async markCancelled(
    record: InvoicePayment,
    transaction?: EntityManager,
  ): Promise<void> {
    await this.update(
      record.id,
      { status: InvoicePaymentStatus.CANCELLED },
      record.rowversion,
      InvoicePaymentAction.CANCEL,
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
