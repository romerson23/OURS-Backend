import { FinancialCategoryTypes } from '@src/types/financial-category';
import type { CategoryType } from '@src/types/financial-category';
import type { TFinancialTransaction } from '@src/types/financial-transaction';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn
} from 'typeorm';
import { FinancialRecord } from './financial_record.entity';
import { Branch } from './branch.entity';

@Entity({ name: 'financial_transactions' })
export class FinancialTransaction implements TFinancialTransaction {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('decimal', { nullable: false, precision: 19, scale: 4 })
  amount!: number;

  @Column({
    type: 'enum',
    enum: FinancialCategoryTypes,
    nullable: false
  })
  type!: CategoryType;

  @Column('date', { nullable: false })
  date!: Date;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @ManyToOne(() => FinancialRecord, (financial_record) => financial_record.financial_transactions, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'financial_record_id' })
  financial_record!: FinancialRecord;

  @ManyToOne(() => Branch, (branch) => branch.financial_transactions, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;
}
