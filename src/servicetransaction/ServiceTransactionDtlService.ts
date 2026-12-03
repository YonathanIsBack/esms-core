import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { BaseService } from 'src/core/BaseService';
import { ServiceTransactionDtl } from './model/ServiceTransactionDtl.entity';
import { ServiceTransactionDetailDto } from 'src/types/ServiceTransactionDetailDto';

@Injectable()
export class ServiceTransactionDtlService extends BaseService<ServiceTransactionDtl> {
  constructor(
    @InjectRepository(ServiceTransactionDtl)
    repository: Repository<ServiceTransactionDtl>,
  ) {
    super(ServiceTransactionDtl, repository, 'Service Transaction Detail');
  }

  async saveBulk(
    details: ServiceTransactionDetailDto[],
    transactionId: number,
    transaction?: EntityManager,
  ): Promise<ServiceTransactionDtl[]> {
    const savedDetails: ServiceTransactionDtl[] = [];

    for (const detail of details) {
      savedDetails.push(
        await this.createDetail(detail, transactionId, transaction),
      );
    }

    return savedDetails;
  }

  async createDetail(
    detail: ServiceTransactionDetailDto,
    transactionId: number,
    transaction?: EntityManager,
  ): Promise<ServiceTransactionDtl> {
    return this.save(
      {
        transactionId,
        itemName: detail.itemName,
        solution: detail.solution,
        price: detail.price,
        symptom: null,
        breakdown: null,
      },
      transaction,
    );
  }

  async getDetailsByTransactionId(
    transactionId: number,
    transaction?: EntityManager,
  ): Promise<ServiceTransactionDtl[]> {
    return this.getRepository(transaction).find({
      where: { transactionId },
      order: { id: 'ASC' },
    });
  }
}
