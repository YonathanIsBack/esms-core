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

@Entity('service_transaction_dtl_tbl')
export class ServiceTransactionDtl {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => ServiceTransaction)
  @JoinColumn({ name: 'transaction_id' })
  serviceTransaction: ServiceTransaction;

  @Column({ name: 'transaction_id', type: 'bigint' })
  transactionId: number;

  @Column({ name: 'item_name' })
  itemName: string;

  @Column({ name: 'symptom', nullable: true })
  symptom: string | null;

  @Column({ name: 'breakdown', nullable: true })
  breakdown: string | null;

  @Column({ name: 'solution', nullable: true })
  solution: string | null;

  @Column({
    name: 'price',
    type: 'decimal',
    precision: 22,
    scale: 6,
    nullable: true,
  })
  price: number | null;

  @Column({ name: 'rowversion', default: 1 })
  rowversion: number;

  @CreateDateColumn({ name: 'created_at', default: () => 'NOW()' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
