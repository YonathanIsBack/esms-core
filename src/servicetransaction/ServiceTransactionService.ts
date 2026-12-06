import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Like, Repository } from 'typeorm';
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
import { RecordValidationException } from 'src/core/exception/RecordValidationException';
import { withAuditSource } from 'src/core/RequestContext';
import { ServiceTransactionAction } from 'src/constant/action/ServiceTransaction';
import { ServiceTransactionStatus } from 'src/constant/status/ServiceTransaction';
import { CustomerService } from 'src/customer/CustomerService';
import { InvoicePaymentService } from 'src/invoicepayment/InvoicePaymentService';
import { PaymentMethodService } from 'src/paymentmethod/PaymentMethodService';
import { ServiceTransaction } from './model/ServiceTransaction.entity';
import { ServiceTransactionRequestDto } from './model/request/ServiceTransactionRequestDto';
import { ServiceTransactionDtlService } from './ServiceTransactionDtlService';

const OPERATIONS_BY_STATUS: Record<string, Operation[]> = {
  [ServiceTransactionStatus.CREATED]: [
    {
      operationName: ServiceTransactionAction.GENERATE_INVOICE,
      displayName: 'Generate Invoice',
    },
    { operationName: ServiceTransactionAction.CANCEL, displayName: 'Cancel' },
  ],
  [ServiceTransactionStatus.WAITING_FOR_PAYMENT]: [
    { operationName: ServiceTransactionAction.PAY, displayName: 'Pay' },
    {
      operationName: ServiceTransactionAction.REGENERATE_INVOICE,
      displayName: 'Regenerate Invoice',
    },
    { operationName: ServiceTransactionAction.CANCEL, displayName: 'Cancel' },
  ],
  [ServiceTransactionStatus.PAID]: [],
  [ServiceTransactionStatus.CANCELLED]: [],
};

@Injectable()
export class ServiceTransactionService extends BaseService<ServiceTransaction> {
  constructor(
    @InjectRepository(ServiceTransaction)
    repository: Repository<ServiceTransaction>,
    private readonly customerService: CustomerService,
    private readonly serviceTransactionDtlService: ServiceTransactionDtlService,
    private readonly paymentMethodService: PaymentMethodService,
    private readonly invoicePaymentService: InvoicePaymentService,
  ) {
    super(ServiceTransaction, repository, 'Service Transaction');
  }

  async findByCode(
    transactionCode: string,
    transaction?: EntityManager,
  ): Promise<ServiceTransaction> {
    const record = await this.getRepository(transaction).findOne({
      where: { transactionCode },
      relations: { customer: true, serviceTransactionDtls: true },
    });

    if (record == null) {
      throw new EntityNotFoundException('Service Transaction');
    }

    return record;
  }

  async getAll(
    options: PaginationOptions = {},
    transaction?: EntityManager,
  ): Promise<PaginatedResult<ServiceTransaction>> {
    return this.findAllPaginated(options, transaction);
  }

  protected override buildListRelations(): string[] {
    return ['customer', 'serviceTransactionDtls'];
  }

  async fetchOperations(
    transactionCode: string,
    transaction?: EntityManager,
  ): Promise<Operation[]> {
    const record = await this.getTransactionByCode(
      transactionCode,
      transaction,
    );

    return await this.buildOperations(record);
  }

  async create(
    requestDto: ServiceTransactionRequestDto,
    transaction?: EntityManager,
  ): Promise<ServiceTransaction> {
    const customer = await this.customerService.getOneById(
      requestDto.customerId,
      transaction,
    );

    const savedTransaction = await this.save(
      {
        transactionCode: this.generateTransactionCode(),
        customerId: customer.id,
        transactionDate: new Date(requestDto.transactionDate),
        status: ServiceTransactionStatus.CREATED,
        totalPayment: this.calculateTotalPayment(requestDto),
      },
      transaction,
    );

    await withAuditSource(this.buildAuditSource(savedTransaction.id), () =>
      this.serviceTransactionDtlService.saveBulk(
        requestDto.detail,
        savedTransaction.id,
        transaction,
      ),
    );

    return this.findByCode(savedTransaction.transactionCode, transaction);
  }

  async updateTransaction(
    transactionCode: string,
    requestDto: ServiceTransactionRequestDto,
    incomingRowVersion: number,
    transaction?: EntityManager,
  ): Promise<ServiceTransaction> {
    const record = await this.getTransactionByCode(transactionCode, transaction);

    if (record.status !== ServiceTransactionStatus.CREATED) {
      throw new RecordValidationException(
        'Transaction cannot be change because status is no longer CREATED',
      );
    }

    await this.update(
      record.id,
      {
        transactionDate: new Date(requestDto.transactionDate),
        totalPayment: this.calculateTotalPayment(requestDto),
      },
      incomingRowVersion,
      ServiceTransactionAction.EDIT,
      transaction,
    );

    await withAuditSource(this.buildAuditSource(record.id), async () => {
      await this.serviceTransactionDtlService.replaceDetails(
        record.id,
        requestDto.detail,
        transaction,
      );
    });

    return this.findByCode(transactionCode, transaction);
  }

  async operation(
    operationName: string,
    transactionCode: string,
    additionalInformation: Record<string, unknown>,
    transaction?: EntityManager,
  ): Promise<void> {
    const record = await this.getTransactionByCode(
      transactionCode,
      transaction,
    );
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
      case ServiceTransactionAction.GENERATE_INVOICE:
        await this.generateInvoice(record, additionalInformation, transaction);
        return;
      case ServiceTransactionAction.REGENERATE_INVOICE:
        await this.regenerateInvoice(
          record,
          additionalInformation,
          transaction,
        );
        return;
      case ServiceTransactionAction.PAY:
        await this.pay(record, additionalInformation, transaction);
        return;
      case ServiceTransactionAction.CANCEL:
        await this.cancel(record, additionalInformation, transaction);
        return;
      default:
        throw new NoOperationFoundException(operationName);
    }
  }

  private async regenerateInvoice(
    record: ServiceTransaction,
    additionalInformation: Record<string, unknown>,
    transaction?: EntityManager,
  ): Promise<void> {
    if (record.status !== ServiceTransactionStatus.WAITING_FOR_PAYMENT) {
      throw new OperationConditionUnsatisfiedException(
        'Transaction status is not WAITING_FOR_PAYMENT',
      );
    }

    const paymentMethod = await this.paymentMethodService.getOneById(
      Number(additionalInformation.paymentMethodId),
      transaction,
    );

    await withAuditSource(this.buildAuditSource(record.id), async () => {
      await this.invoicePaymentService.cancelByTransactionId(
        record.id,
        transaction,
      );
      await this.invoicePaymentService.create(
        record.id,
        paymentMethod,
        transaction,
      );
    });
  }

  private async generateInvoice(
    record: ServiceTransaction,
    additionalInformation: Record<string, unknown>,
    transaction?: EntityManager,
  ): Promise<void> {
    if (record.status !== ServiceTransactionStatus.CREATED) {
      throw new OperationConditionUnsatisfiedException(
        'Transaction status is not CREATED',
      );
    }

    const paymentMethod = await this.paymentMethodService.getOneById(
      Number(additionalInformation.paymentMethodId),
      transaction,
    );

    await this.update(
      record.id,
      { status: ServiceTransactionStatus.WAITING_FOR_PAYMENT },
      record.rowversion,
      ServiceTransactionAction.GENERATE_INVOICE,
      transaction,
    );

    await withAuditSource(this.buildAuditSource(record.id), () =>
      this.invoicePaymentService.create(record.id, paymentMethod, transaction),
    );
  }

  private async cancel(
    record: ServiceTransaction,
    additionalInformation: Record<string, unknown>,
    transaction?: EntityManager,
  ): Promise<void> {
    if (
      record.status !== ServiceTransactionStatus.CREATED &&
      record.status !== ServiceTransactionStatus.WAITING_FOR_PAYMENT
    ) {
      throw new OperationConditionUnsatisfiedException(
        'Transaction status is neither CREATED nor WAITING_FOR_PAYMENT',
      );
    }

    await withAuditSource(this.buildAuditSource(record.id), () =>
      this.invoicePaymentService.cancelByTransactionId(record.id, transaction),
    );

    await this.update(
      record.id,
      {
        status: ServiceTransactionStatus.CANCELLED,
        finishedDate: new Date(),
      },
      record.rowversion,
      ServiceTransactionAction.CANCEL,
      transaction,
    );
  }

  private async pay(
    record: ServiceTransaction,
    additionalInformation: Record<string, unknown>,
    transaction?: EntityManager,
  ): Promise<void> {
    if (record.status !== ServiceTransactionStatus.WAITING_FOR_PAYMENT) {
      throw new OperationConditionUnsatisfiedException(
        'Transaction status is not WAITING_FOR_PAYMENT',
      );
    }

    const invoicePayment =
      await this.invoicePaymentService.getGeneratedByTransactionId(
        record.id,
        transaction,
      );
    const paymentAmount = this.resolvePaymentAmount(
      record,
      additionalInformation.paymentAmount,
    );

    await withAuditSource(this.buildAuditSource(record.id), () =>
      this.invoicePaymentService.settle(
        invoicePayment.id,
        paymentAmount,
        (additionalInformation.proofOfPayment as Buffer) ?? null,
        (additionalInformation.referenceCode as string) ?? null,
        invoicePayment.rowversion,
        transaction,
      ),
    );

    await this.update(
      record.id,
      {
        status: ServiceTransactionStatus.PAID,
        paymentDate: new Date(),
        proofOfPayment:
          (additionalInformation.proofOfPayment as Buffer) ?? null,
      },
      record.rowversion,
      ServiceTransactionAction.PAY,
      transaction,
    );
  }

  private resolvePaymentAmount(
    record: ServiceTransaction,
    incomingPaymentAmount: unknown,
  ): number {
    const totalPayment = this.calculateRecordTotal(record);

    if (incomingPaymentAmount == null || incomingPaymentAmount === '') {
      return totalPayment;
    }

    const paymentAmount = Number(incomingPaymentAmount);

    if (Number.isNaN(paymentAmount)) {
      throw new RecordValidationException('Payment amount must be a number');
    }

    if (paymentAmount !== totalPayment) {
      throw new RecordValidationException(
        'Payment amount must be equal to the transaction total',
      );
    }

    return paymentAmount;
  }

  private calculateRecordTotal(record: ServiceTransaction): number {
    const detailTotal = (record.serviceTransactionDtls ?? []).reduce(
      (total, detail) => total + Number(detail.price ?? 0),
      0,
    );

    return detailTotal > 0 ? detailTotal : Number(record.totalPayment ?? 0);
  }

  protected override buildSearchWhereClause(
    searchParam: string | undefined,
    options: PaginationOptions,
  ): Record<string, unknown> | undefined {
    const statusFilter =
      options.status == null ? {} : { status: options.status as string };

    if (searchParam == null || searchParam === '') {
      return Object.keys(statusFilter).length === 0 ? undefined : statusFilter;
    }

    return { transactionCode: Like(`%${searchParam}%`), ...statusFilter };
  }

  protected override async buildOperations(
    record: ServiceTransaction,
  ): Promise<Operation[]> {
    const operations = OPERATIONS_BY_STATUS[record.status] ?? [];

    if (
      record.status !== ServiceTransactionStatus.WAITING_FOR_PAYMENT ||
      (await this.invoicePaymentService.hasGeneratedInvoice(record.id))
    ) {
      return operations;
    }

    return operations.filter(
      (operation) => operation.operationName !== ServiceTransactionAction.PAY,
    );
  }

  protected override getReadableColumnName(columnName: string): string {
    const columnMapping: Record<string, string> = {
      transactionCode: 'Transaction Code',
      transactionDate: 'Transaction Date',
      status: 'Status',
      finishedDate: 'Finished Date',
      invoiceDate: 'Invoice Date',
      paymentDate: 'Payment Date',
      totalPayment: 'Total Payment',
      customerId: 'Customer',
    };

    return columnMapping[columnName] ?? columnName;
  }

  private async getTransactionByCode(
    transactionCode: string,
    transaction?: EntityManager,
  ): Promise<ServiceTransaction> {
    const record = await this.getRepository(transaction).findOne({
      where: { transactionCode },
      relations: { customer: true, serviceTransactionDtls: true },
    });

    if (record == null) {
      throw new EntityNotFoundException('Service Transaction');
    }

    return record;
  }

  private generateTransactionCode(): string {
    return Date.now().toString();
  }

  private calculateTotalPayment(
    requestDto: ServiceTransactionRequestDto,
  ): number {
    return requestDto.detail.reduce(
      (total, detail) => total + (Number(detail.price) || 0),
      0,
    );
  }
}
