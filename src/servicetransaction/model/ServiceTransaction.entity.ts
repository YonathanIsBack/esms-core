import { Customer } from 'src/customer/model/Customer.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ServiceTransactionDtl } from './ServiceTransactionDtl.entity';

@Entity('service_transaction_tbl')
export class ServiceTransaction {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'transaction_code' })
  transactionCode: string;

  @ManyToOne(() => Customer)
  @JoinColumn({ name: 'customer_id' })
  customer: Customer;

  @Column({ name: 'customer_id', type: 'bigint' })
  customerId: number;

  @Column({ name: 'transaction_date' })
  transactionDate: Date;

  @Column({ name: 'status' })
  status: string;

  @Column({ name: 'finished_date', type: 'date', nullable: true })
  finishedDate: Date | null;

  @Column({ name: 'invoice_date', type: 'date', nullable: true })
  invoiceDate: Date | null;

  @Column({ name: 'payment_date', type: 'date', nullable: true })
  paymentDate: Date | null;

  @Column({ name: 'proof_of_payment', type: 'blob', nullable: true })
  proofOfPayment: Buffer | null;

  @Column({
    name: 'total_payment',
    type: 'decimal',
    precision: 22,
    scale: 6,
    nullable: true,
  })
  totalPayment: number | null;

  @Column({ name: 'rowversion', default: 1 })
  rowversion: number;

  @CreateDateColumn({ name: 'created_at', default: () => 'NOW()' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => ServiceTransactionDtl, (detail) => detail.serviceTransaction)
  serviceTransactionDtls: ServiceTransactionDtl[];
}
