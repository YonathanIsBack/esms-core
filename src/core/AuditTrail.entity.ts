import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('audit_trail_tbl')
export class AuditTrail {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'model' })
  model: string;

  @Column({ name: 'service_name' })
  serviceName: string;

  @Column({ name: 'package_name', nullable: true })
  packageName: string | null;

  @Column({ name: 'record_id' })
  recordId: number;

  @Column({ name: 'action' })
  action: string;

  @Column({ name: 'old_record', type: 'text', nullable: true })
  oldRecord: string | null;

  @Column({ name: 'new_record', type: 'text', nullable: true })
  newRecord: string | null;

  @Column({ name: 'user_id', nullable: true })
  userId: number | null;

  @Column({ name: 'username', nullable: true })
  username: string | null;

  @Column({ name: 'source_id', nullable: true })
  sourceId: number | null;

  @Column({ name: 'source_service_name', nullable: true })
  sourceServiceName: string | null;

  @Column({ name: 'source_package_name', nullable: true })
  sourcePackageName: string | null;

  @Column({ name: 'source_url', nullable: true })
  sourceUrl: string | null;

  @Column({ name: 'source_menu_url', nullable: true })
  sourceMenuUrl: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

export type AuditTrailEntry = AuditTrail & { explanation: string };
