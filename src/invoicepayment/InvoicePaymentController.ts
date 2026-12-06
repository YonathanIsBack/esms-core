import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import type { Request } from 'express';
import { BaseController } from 'src/core/BaseController';
import { PaginatedResult } from 'src/core/BaseService';
import { TransactionInterceptor } from 'src/core/TransactionInterceptor';
import { validateRequiredField } from 'src/core/validations';
import { ok, okWithBody, okWithPagination } from 'src/core/responseBuilder';
import { InvoicePayment } from './model/InvoicePayment.entity';
import { buildInvoicePayment } from './buildInvoicePayment';
import { InvoicePaymentService } from './InvoicePaymentService';

@Controller('invoice-payment')
export class InvoicePaymentController extends BaseController {
  constructor(private readonly invoicePaymentService: InvoicePaymentService) {
    super(invoicePaymentService);
  }

  @Get()
  async getAll(@Req() request: Request): Promise<unknown> {
    const result: PaginatedResult<InvoicePayment> =
      await this.invoicePaymentService.getAll(this.extractPagination(request));

    return okWithPagination(
      result.pagination,
      result.data.map(buildInvoicePayment),
    );
  }

  @Get(':invoiceCode/operation')
  async getOperations(
    @Param('invoiceCode') invoiceCode: string,
  ): Promise<unknown> {
    return okWithBody(
      await this.invoicePaymentService.getOperationsByCode(invoiceCode),
    );
  }

  @Post(':invoiceCode/operation')
  @UseInterceptors(TransactionInterceptor)
  async operate(
    @Param('invoiceCode') invoiceCode: string,
    @Body()
    requestBody: {
      operationName: string;
      operation: Record<string, unknown> | string | null | undefined;
    },
  ): Promise<unknown> {
    validateRequiredField('Operation Name', requestBody.operationName);

    await this.invoicePaymentService.operation(
      invoiceCode,
      requestBody.operationName,
      this.parseOperation(requestBody.operation),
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

  @Get(':invoiceCode')
  async getOne(@Param('invoiceCode') invoiceCode: string): Promise<unknown> {
    return okWithBody(
      buildInvoicePayment(
        await this.invoicePaymentService.findByCode(invoiceCode),
      ),
    );
  }

  @Get(':invoiceCode/audit-trail')
  async getAuditTrail(@Req() request: Request): Promise<unknown> {
    return okWithBody(await this.getAuditTrails(request));
  }
}
