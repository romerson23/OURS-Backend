import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn
} from 'typeorm';
import { FinancialCategory } from './financial_category.entity';
import { RepeatTypeOptions } from '@src/types/financial-record';
import type { CustomRange, RepeatType, TFinancialRecord } from '@src/types/financial-record';
import { FinancialTransaction } from './financial_transaction.entity';
import { Branch } from './branch.entity';

@Entity({ name: 'financial_records' })
export class FinancialRecord implements TFinancialRecord {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  name!: string;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @Column({
    type: 'enum',
    enum: RepeatTypeOptions,
    nullable: true
  })
  repeat_type!: RepeatType;

  @Column('decimal', { nullable: true, precision: 19, scale: 4 })
  initial_amount!: number;

  @Column('boolean', { default: false })
  is_child!: boolean;

  @Column('simple-json', { default: null })
  custom_range?: CustomRange | undefined;

  @Column('boolean', { default: false })
  is_split!: boolean;

  @ManyToOne(() => FinancialCategory, (financial_category) => financial_category.financial_records, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'financial_category_id' })
  financial_category!: FinancialCategory;

  @OneToMany(() => FinancialTransaction, (financial_transaction) => financial_transaction.financial_record)
  financial_transactions!: FinancialTransaction[];

  @ManyToOne(() => Branch, (branch) => branch.financial_records, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;

  /** Declare tree */
  @OneToMany(() => FinancialRecord, (financial_record) => financial_record.parent)
  children!: FinancialRecord[];

  @ManyToOne(() => FinancialRecord, (financial_record) => financial_record.children, {
    nullable: true,
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'parent_id' })
  parent!: FinancialRecord;
}
