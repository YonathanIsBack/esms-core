import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Like, Repository } from 'typeorm';
import {
  BaseService,
  PaginatedResult,
  PaginationOptions,
} from 'src/core/BaseService';
import { EntityAlreadyExistException } from 'src/core/exception/EntityAlreadyExistException';
import { PaymentMethod } from './model/PaymentMethod.entity';
import { PaymentMethodDto } from './model/PaymentMethodDto';

@Injectable()
export class PaymentMethodService extends BaseService<PaymentMethod> {
  constructor(
    @InjectRepository(PaymentMethod) repository: Repository<PaymentMethod>,
  ) {
    super(PaymentMethod, repository, 'Payment Method');
  }

  async getAll(
    options: PaginationOptions = {},
    transaction?: EntityManager,
  ): Promise<PaginatedResult<PaymentMethod>> {
    return this.findAllPaginated(options, transaction);
  }

  protected override buildSearchWhereClause(
    searchParam: string | undefined,
  ): Record<string, unknown> | undefined {
    if (searchParam == null || searchParam === '') {
      return undefined;
    }

    return { methodName: Like(`%${searchParam}%`) };
  }

  async create(
    paymentMethodDto: PaymentMethodDto,
    transaction?: EntityManager,
  ): Promise<PaymentMethod> {
    await this.assertMethodNameUnique(paymentMethodDto.methodName, transaction);

    return this.save(paymentMethodDto.createPaymentMethod(), transaction);
  }

  async updatePaymentMethod(
    paymentMethodId: number,
    paymentMethodDto: PaymentMethodDto,
    rowversion: number,
    transaction?: EntityManager,
  ): Promise<PaymentMethod> {
    await this.assertMethodNameUnique(
      paymentMethodDto.methodName,
      transaction,
      paymentMethodId,
    );

    return this.update(
      paymentMethodId,
      paymentMethodDto.createPaymentMethod(),
      rowversion,
      'update',
      transaction,
    );
  }

  protected override getReadableColumnName(columnName: string): string {
    const columnMapping: Record<string, string> = {
      methodName: 'Method Name',
      accountNumber: 'Account Number',
      accountHolderName: 'Account Holder Name',
      rowversion: 'Rowversion',
    };

    return columnMapping[columnName] ?? columnName;
  }

  private async assertMethodNameUnique(
    methodName: string,
    transaction?: EntityManager,
    excludedPaymentMethodId?: number,
  ): Promise<void> {
    const existingPaymentMethod = await this.getRepository(transaction).findOne({
      where: { methodName },
    });

    if (
      existingPaymentMethod != null &&
      Number(existingPaymentMethod.id) !== Number(excludedPaymentMethodId)
    ) {
      throw new EntityAlreadyExistException('name', 'Payment Method');
    }
  }
}
