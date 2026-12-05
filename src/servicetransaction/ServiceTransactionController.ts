import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Put,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import type { Request } from 'express';
import dayjs from 'dayjs';
import { BaseController } from 'src/core/BaseController';
import { TransactionInterceptor } from 'src/core/TransactionInterceptor';
import {
  ok,
  okWithBody,
  createdWithBody,
  okWithPagination,
} from 'src/core/responseBuilder';
import { validateRequiredField } from 'src/core/validations';
import PlainInvoiceUtil from 'src/util/PlainInvoiceUtil';
import { ServiceTransaction } from './model/ServiceTransaction.entity';
import { ServiceTransactionRequestDto } from './model/request/ServiceTransactionRequestDto';
import { ServiceTransactionService } from './ServiceTransactionService';
import { Operation } from 'src/core/BaseService';

@Controller('service-transaction')
export class ServiceTransactionController extends BaseController {
  constructor(
    private readonly serviceTransactionService: ServiceTransactionService,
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
  async fetchOperations(
    @Param('transactionCode') transactionCode: string,
  ): Promise<unknown> {
    return okWithBody(
      await this.serviceTransactionService.fetchOperations(transactionCode),
    );
  }

  @Get(':transactionCode/invoice/plain')
  @Header('Content-Type', 'text/plain')
  async invoicePlainText(
    @Param('transactionCode') transactionCode: string,
  ): Promise<string> {
    const transaction =
      await this.serviceTransactionService.findByCode(transactionCode);

    return PlainInvoiceUtil.buildPlainInvoice(transaction);
  }

  @Get(':transactionCode/audit-trail')
  async getAuditTrailByCode(
    @Param('transactionCode') transactionCode: string,
  ): Promise<unknown> {
    const transaction =
      await this.serviceTransactionService.findByCode(transactionCode);

    return okWithBody(
      await this.serviceTransactionService.getAuditTrails(transaction.id),
    );
  }

  @Get(':transactionCode')
  async findByCode(
    @Param('transactionCode') transactionCode: string,
  ): Promise<unknown> {
    const transaction =
      await this.serviceTransactionService.findByCode(transactionCode);

    return okWithBody(this.buildTransaction(transaction));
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
  async operate(
    @Param('transactionCode') transactionCode: string,
    @Body()
    requestBody: { operationName: string; operation: Record<string, unknown> },
  ): Promise<unknown> {
    validateRequiredField('Operation Name', requestBody.operationName);

    await this.serviceTransactionService.operation(
      requestBody.operationName,
      transactionCode,
      requestBody.operation ?? {},
    );

    return ok();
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
      transaction_date: dayjs(transaction.transactionDate).format('DD-MM-YYYY'),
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
