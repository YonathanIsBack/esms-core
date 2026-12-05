import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PaymentMethod } from 'src/paymentmethod/model/PaymentMethod.entity';
import { ServiceTransaction } from 'src/servicetransaction/model/ServiceTransaction.entity';

@Entity('invoice_payment_tbl')
export class InvoicePayment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'invoice_code' })
  invoiceCode: string;

  @ManyToOne(() => ServiceTransaction)
  @JoinColumn({ name: 'transaction_id' })
  serviceTransaction: ServiceTransaction;

  @Column({ name: 'transaction_id', type: 'bigint' })
  transactionId: number;

  @ManyToOne(() => PaymentMethod)
  @JoinColumn({ name: 'payment_method_id' })
  paymentMethod: PaymentMethod;

  @Column({ name: 'payment_method_id', type: 'bigint' })
  paymentMethodId: number;

  @Column({ name: 'date_generated', type: 'date' })
  dateGenerated: Date;

  @Column({
    name: 'payment_amount',
    type: 'decimal',
    precision: 22,
    scale: 6,
    nullable: true,
  })
  paymentAmount: number | null;

  @Column({ name: 'proof_of_payment', type: 'mediumblob', nullable: true })
  proofOfPayment: Buffer | null;

  @Column({ name: 'reference_code', nullable: true })
  referenceCode: string | null;

  @Column({ name: 'status' })
  status: string;

  @Column({ name: 'rowversion', default: 1 })
  rowversion: number;

  @CreateDateColumn({ name: 'created_at', default: () => 'NOW()' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
