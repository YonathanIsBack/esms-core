import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { BaseService } from 'src/core/BaseService';
import { RecordValidationException } from 'src/core/exception/RecordValidationException';
import { ServiceTransactionDtl } from './model/ServiceTransactionDtl.entity';
import { ServiceTransactionDtlPhoto } from './model/ServiceTransactionDtlPhoto.entity';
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

  async replaceDetails(
    transactionId: number,
    details: ServiceTransactionDetailDto[],
    transaction?: EntityManager,
  ): Promise<ServiceTransactionDtl[]> {
    const existingDetails = await this.getDetailsByTransactionId(
      transactionId,
      transaction,
    );
    const existingIds = existingDetails.map((detail) => detail.id);

    if (existingIds.length > 0) {
      const photoCount = await this.getRepository(transaction)
        .manager.getRepository(ServiceTransactionDtlPhoto)
        .count({ where: { transactionDtlId: In(existingIds) } });

      if (photoCount > 0) {
        throw new RecordValidationException(
          'Item detail with photo cannot be replaced',
        );
      }

      await this.getRepository(transaction).delete({ transactionId } as never);
    }

    return this.saveBulk(details, transactionId, transaction);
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
