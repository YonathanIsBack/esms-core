import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ServiceTransaction } from './ServiceTransaction.entity';
import { ServiceTransactionDtl } from './ServiceTransactionDtl.entity';

@Entity('service_transaction_dtl_photo_tbl')
export class ServiceTransactionDtlPhoto {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => ServiceTransaction)
  @JoinColumn({ name: 'transaction_id' })
  serviceTransaction: ServiceTransaction;

  @Column({ name: 'transaction_id', type: 'bigint' })
  transactionId: number;

  @ManyToOne(() => ServiceTransactionDtl)
  @JoinColumn({ name: 'transaction_dtl_id' })
  serviceTransactionDtl: ServiceTransactionDtl;

  @Column({ name: 'transaction_dtl_id', type: 'bigint' })
  transactionDtlId: number;

  @Column({ name: 'photo', type: 'blob' })
  photo: Buffer;

  @Column({ name: 'caption', nullable: true })
  caption: string | null;

  @Column({ name: 'rowversion', default: 1 })
  rowversion: number;

  @CreateDateColumn({ name: 'created_at', default: () => 'NOW()' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
