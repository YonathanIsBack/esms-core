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
import { Customer } from './model/Customer.entity';
import { CustomerDto } from './model/CustomerDto';
import { CustomerService } from './CustomerService';

@Controller('customer')
export class CustomerController extends BaseController {
  constructor(private readonly customerService: CustomerService) {
    super(customerService);
  }

  @Get()
  async getAll(@Req() request: Request): Promise<unknown> {
    const result: PaginatedResult<Customer> = await this.customerService.getAll(
      this.extractPagination(request),
    );

    return okWithPagination(result.pagination, result.data);
  }

  @Get(':customerId')
  async getOne(@Param('customerId', ParseIntPipe) customerId: number): Promise<unknown> {
    const customer = await this.customerService.getOneById(customerId);

    return okWithBody(customer);
  }

  @Get(':customerId/audit-trail')
  async getAuditTrail(@Req() request: Request): Promise<unknown> {
    return okWithBody(await this.getAuditTrails(request));
  }

  @Post()
  async create(@Body() customerDto: CustomerDto): Promise<unknown> {
    validateRequiredField('Customer Name', customerDto.customerName);

    const customer = await this.customerService.create(
      new CustomerDto(customerDto),
    );

    return createdWithBody(customer);
  }

  @Put(':customerId')
  async update(
    @Body() customerDto: CustomerDto,
    @Param('customerId', ParseIntPipe) customerId: number,
    @Body('rowversion') rowversion: number,
  ): Promise<unknown> {
    validateRequiredField('Customer Name', customerDto.customerName);

    const customer = await this.customerService.update(
      customerId,
      new CustomerDto(customerDto),
      rowversion,
    );

    return okWithBody(customer);
  }

  @Delete(':customerId')
  async delete(@Param('customerId', ParseIntPipe) customerId: number): Promise<unknown> {
    await this.customerService.delete(customerId);

    return ok();
  }
}
