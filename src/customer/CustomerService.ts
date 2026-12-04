import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Like, Repository } from 'typeorm';
import {
  BaseService,
  PaginatedResult,
  PaginationOptions,
} from 'src/core/BaseService';
import { EntityAlreadyExistException } from 'src/core/exception/EntityAlreadyExistException';
import { Customer } from './model/Customer.entity';
import { CustomerDto } from './model/CustomerDto';

@Injectable()
export class CustomerService extends BaseService<Customer> {
  constructor(@InjectRepository(Customer) repository: Repository<Customer>) {
    super(Customer, repository, 'Customer');
  }

  async getAll(
    options: PaginationOptions = {},
    transaction?: EntityManager,
  ): Promise<PaginatedResult<Customer>> {
    return this.findAllPaginated(options, transaction);
  }

  protected override buildSearchWhereClause(
    searchParam: string | undefined,
  ): Record<string, unknown> | undefined {
    if (searchParam == null || searchParam === '') {
      return undefined;
    }

    return { customerName: Like(`%${searchParam}%`) };
  }

  async create(
    customerDto: CustomerDto,
    transaction?: EntityManager,
  ): Promise<Customer> {
    await this.assertCustomerNameUnique(customerDto.customerName, transaction);

    return this.save(customerDto.createCustomer(), transaction);
  }

  async update(
    customerId: number,
    customerDto: CustomerDto,
    rowversion: number,
    transaction?: EntityManager,
  ): Promise<Customer> {
    await this.assertCustomerNameUnique(
      customerDto.customerName,
      transaction,
      customerId,
    );

    return super.update(
      customerId,
      customerDto.createCustomer(),
      rowversion,
      'update',
      transaction,
    );
  }

  protected override getReadableColumnName(columnName: string): string {
    const columnMapping: Record<string, string> = {
      customerName: 'Customer Name',
      customerPhone: 'Customer Phone',
      customerAddress: 'Customer Address',
      rowversion: 'Rowversion',
    };

    return columnMapping[columnName] ?? columnName;
  }

  private async assertCustomerNameUnique(
    customerName: string,
    transaction?: EntityManager,
    excludedCustomerId?: number,
  ): Promise<void> {
    const existingCustomer = await this.getRepository(transaction).findOne({
      where: { customerName },
    });

    if (
      existingCustomer != null &&
      Number(existingCustomer.id) !== Number(excludedCustomerId)
    ) {
      throw new EntityAlreadyExistException('name', 'Customer');
    }
  }
}
