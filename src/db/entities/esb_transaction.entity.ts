import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn
} from 'typeorm';
import { Branch } from './branch.entity';
import { type CategoryType, FinancialCategoryTypes } from '@src/types/financial-category';
import { ESBRecord } from './esb_record.entity';

@Entity({ name: 'esb_transactions' })
export class ESBTransaction {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('decimal', { nullable: false, precision: 19, scale: 4 })
  amount!: number;

  @Column('date', { nullable: false })
  date!: Date;

  @Column({
    type: 'enum',
    enum: FinancialCategoryTypes,
    nullable: false
  })
  type!: CategoryType;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @ManyToOne(() => Branch, (branch) => branch.esb_transactions, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;

  @ManyToOne(() => ESBRecord, (esb_record) => esb_record.esb_transactions, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'esb_record_id' })
  esb_record!: ESBRecord;
}
