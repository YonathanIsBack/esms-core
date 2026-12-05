import { Controller, Get, Param, Req } from '@nestjs/common';
import type { Request } from 'express';
import { BaseController } from 'src/core/BaseController';
import { PaginatedResult } from 'src/core/BaseService';
import { okWithBody, okWithPagination } from 'src/core/responseBuilder';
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
