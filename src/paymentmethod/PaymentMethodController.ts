import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { BaseController } from 'src/core/BaseController';
import { PaginatedResult } from 'src/core/BaseService';
import { validateRequiredField } from 'src/core/validations';
import {
  createdWithBody,
  ok,
  okWithBody,
  okWithPagination,
} from 'src/core/responseBuilder';
import { PaymentMethod } from './model/PaymentMethod.entity';
import { PaymentMethodDto } from './model/PaymentMethodDto';
import { PaymentMethodService } from './PaymentMethodService';

@Controller('payment-method')
export class PaymentMethodController extends BaseController {
  constructor(private readonly paymentMethodService: PaymentMethodService) {
    super(paymentMethodService);
  }

  @Get()
  async getAll(@Req() request: Request): Promise<unknown> {
    const result: PaginatedResult<PaymentMethod> =
      await this.paymentMethodService.getAll(this.extractPagination(request));

    return okWithPagination(result.pagination, result.data);
  }

  @Get(':paymentMethodId')
  async getOne(
    @Param('paymentMethodId', ParseIntPipe) paymentMethodId: number,
  ): Promise<unknown> {
    return okWithBody(await this.paymentMethodService.getOneById(paymentMethodId));
  }

  @Get(':paymentMethodId/audit-trail')
  async getAuditTrail(@Req() request: Request): Promise<unknown> {
    return okWithBody(await this.getAuditTrails(request));
  }

  @Post()
  async create(@Body() paymentMethodDto: PaymentMethodDto): Promise<unknown> {
    const requestDto = new PaymentMethodDto(paymentMethodDto);

    validateRequiredField('Method Name', requestDto.methodName);

    const paymentMethod = await this.paymentMethodService.create(requestDto);

    return createdWithBody(paymentMethod);
  }

  @Put(':paymentMethodId')
  async update(
    @Body() paymentMethodDto: PaymentMethodDto,
    @Param('paymentMethodId', ParseIntPipe) paymentMethodId: number,
    @Body('rowversion') rowversion: number,
  ): Promise<unknown> {
    const requestDto = new PaymentMethodDto(paymentMethodDto);

    validateRequiredField('Method Name', requestDto.methodName);
    validateRequiredField('Rowversion', rowversion);

    const paymentMethod = await this.paymentMethodService.updatePaymentMethod(
      paymentMethodId,
      requestDto,
      rowversion,
    );

    return okWithBody(paymentMethod);
  }

  @Delete(':paymentMethodId')
  async delete(
    @Param('paymentMethodId', ParseIntPipe) paymentMethodId: number,
  ): Promise<unknown> {
    await this.paymentMethodService.delete(paymentMethodId);

    return ok();
  }
}
