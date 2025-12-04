import { type AuthorityType, authorityTypes, type TReportReceiver } from '@src/types/report-receiver';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn
} from 'typeorm';
import { Branch } from './branch.entity';

@Entity({ name: 'report_receivers' })
export class ReportReceiver implements TReportReceiver {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  email!: string;

  @Column({
    type: 'enum',
    enum: authorityTypes,
    nullable: false
  })
  authority_type!: AuthorityType;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @ManyToOne(() => Branch, (branch) => branch.report_receivers, {
    onDelete: 'RESTRICT'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;
}
