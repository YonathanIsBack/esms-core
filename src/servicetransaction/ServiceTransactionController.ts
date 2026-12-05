import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Put,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { BaseController } from 'src/core/BaseController';
import { FileUploadTypeException } from 'src/core/exception/FileUploadTypeException';
import { TransactionInterceptor } from 'src/core/TransactionInterceptor';
import { validateRequiredField } from 'src/core/validations';
import {
  ok,
  okWithBody,
  createdWithBody,
  okWithPagination,
} from 'src/core/responseBuilder';
import PlainInvoiceUtil from 'src/util/PlainInvoiceUtil';
import { InvoicePaymentService } from 'src/invoicepayment/InvoicePaymentService';
import { buildInvoicePayment } from 'src/invoicepayment/buildInvoicePayment';
import { ServiceTransaction } from './model/ServiceTransaction.entity';
import { ServiceTransactionRequestDto } from './model/request/ServiceTransactionRequestDto';
import { ServiceTransactionService } from './ServiceTransactionService';
import { Operation } from 'src/core/BaseService';

const ALLOWED_PROOF_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];
const MAX_PROOF_BYTES = 5 * 1024 * 1024;

type UploadedProofOfPayment = {
  mimetype: string;
  size: number;
  buffer: Buffer;
};

function validateProofOfPayment(proofOfPayment: UploadedProofOfPayment): void {
  if (!ALLOWED_PROOF_TYPES.includes(proofOfPayment.mimetype)) {
    throw new FileUploadTypeException(ALLOWED_PROOF_TYPES);
  }

  if (proofOfPayment.size > MAX_PROOF_BYTES) {
    throw new FileUploadTypeException(ALLOWED_PROOF_TYPES);
  }
}

@Controller('service-transaction')
export class ServiceTransactionController extends BaseController {
  constructor(
    private readonly serviceTransactionService: ServiceTransactionService,
    private readonly invoicePaymentService: InvoicePaymentService,
  ) {
    super(serviceTransactionService);
  }

  @Get()
  async getAll(@Req() request: Request): Promise<unknown> {
    const result = await this.serviceTransactionService.getAll(
      this.extractPagination(request),
    );

    return okWithPagination(result.pagination, result.data);
  }

  @Get(':transactionCode/operation')
  async getOperations(
    @Param('transactionCode') transactionCode: string,
  ): Promise<unknown> {
    return okWithBody(
      await this.serviceTransactionService.fetchOperations(transactionCode),
    );
  }

  @Get(':transactionCode/invoice/plain')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  async getPlainInvoice(
    @Param('transactionCode') transactionCode: string,
  ): Promise<string> {
    const transaction =
      await this.serviceTransactionService.findByCode(transactionCode);

    return PlainInvoiceUtil.buildPlainInvoice(transaction);
  }

  @Get(':transactionCode/audit-trail')
  async getAuditTrail(@Req() request: Request): Promise<unknown> {
    return okWithBody(await this.getAuditTrails(request));
  }

  @Get(':transactionCode/invoice-payment')
  async getGeneratedInvoicePayment(
    @Param('transactionCode') transactionCode: string,
  ): Promise<unknown> {
    const serviceTransaction =
      await this.serviceTransactionService.findByCode(transactionCode);

    return okWithBody(
      buildInvoicePayment(
        await this.invoicePaymentService.getGeneratedByTransactionId(
          serviceTransaction.id,
        ),
      ),
    );
  }

  @Get(':transactionCode/invoice-payments')
  async getInvoicePayments(
    @Param('transactionCode') transactionCode: string,
  ): Promise<unknown> {
    const serviceTransaction =
      await this.serviceTransactionService.findByCode(transactionCode);

    return okWithBody(
      (
        await this.invoicePaymentService.getAllByTransactionId(
          serviceTransaction.id,
        )
      ).map(buildInvoicePayment),
    );
  }

  @Get(':transactionCode')
  async getOne(
    @Param('transactionCode') transactionCode: string,
  ): Promise<unknown> {
    return okWithBody(
      this.buildTransaction(
        await this.serviceTransactionService.findByCode(transactionCode),
      ),
    );
  }

  @Post()
  @UseInterceptors(TransactionInterceptor)
  async create(
    @Body()
    requestBody: {
      customer_id: number;
      transaction_date: string;
      transaction_detail: [];
    },
  ): Promise<unknown> {
    validateRequiredField('Customer', requestBody.customer_id);
    validateRequiredField('Transaction Date', requestBody.transaction_date);

    const transaction = await this.serviceTransactionService.create(
      new ServiceTransactionRequestDto(requestBody),
    );

    return createdWithBody(this.buildTransaction(transaction));
  }

  @Put(':transactionCode')
  @UseInterceptors(TransactionInterceptor)
  async update(
    @Param('transactionCode') transactionCode: string,
    @Body()
    requestBody: {
      customer_id: number;
      transaction_date: string;
      transaction_detail: [];
      rowversion: number;
    },
  ): Promise<unknown> {
    validateRequiredField('Transaction Date', requestBody.transaction_date);
    validateRequiredField('Rowversion', requestBody.rowversion);

    const transaction = await this.serviceTransactionService.updateTransaction(
      transactionCode,
      new ServiceTransactionRequestDto(requestBody),
      requestBody.rowversion,
    );

    return okWithBody(this.buildTransaction(transaction));
  }

  @Post(':transactionCode/operation')
  @UseInterceptors(TransactionInterceptor)
  @UseInterceptors(FileInterceptor('proofOfPayment'))
  async operate(
    @Param('transactionCode') transactionCode: string,
    @Body()
    requestBody: {
      operationName: string;
      operation: Record<string, unknown> | string;
    },
    @UploadedFile() proofOfPayment?: UploadedProofOfPayment,
  ): Promise<unknown> {
    validateRequiredField('Operation Name', requestBody.operationName);

    const operation = this.parseOperation(requestBody.operation);

    if (operation.proofOfPayment == null && proofOfPayment != null) {
      validateProofOfPayment(proofOfPayment);
      operation.proofOfPayment = proofOfPayment.buffer;
    }

    await this.serviceTransactionService.operation(
      requestBody.operationName,
      transactionCode,
      operation,
    );

    return ok();
  }

  private parseOperation(
    operation: Record<string, unknown> | string | null | undefined,
  ): Record<string, unknown> {
    if (operation == null) {
      return {};
    }

    return typeof operation === 'string'
      ? (JSON.parse(operation) as Record<string, unknown>)
      : operation;
  }

  private buildTransaction(transaction: ServiceTransaction) {
    const details = transaction.serviceTransactionDtls ?? [];

    return {
      id: transaction.id,
      rowversion: transaction.rowversion,
      transaction_code: transaction.transactionCode,
      customer_id: transaction.customerId,
      customer_name: transaction.customer?.customerName,
      customer_phone: transaction.customer?.customerPhone,
      status: transaction.status,
      transaction_date: transaction.transactionDate,
      total_price: details.reduce(
        (total, detail) => Number(detail.price ?? 0) + total,
        0,
      ),
      transaction_dtls: details.map((detail) => ({
        item_name: detail.itemName,
        solution: detail.solution,
        price: detail.price,
      })),
      created_at: transaction.createdAt,
      updated_at: transaction.updatedAt,
    };
  }
}

export type { Operation };
