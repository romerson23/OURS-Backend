import { type CategoryType, FinancialCategoryTypes } from '@src/types/financial-category';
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
import { Branch } from './branch.entity';
import { FinancialCategory } from './financial_category.entity';
import { ESBTransaction } from './esb_transaction.entity';

@Entity({ name: 'esb_records' })
export class ESBRecord {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  name!: string;

  @Column('varchar', { nullable: false, length: 100 })
  account_number!: string;

  @Column({
    type: 'enum',
    enum: FinancialCategoryTypes,
    nullable: false
  })
  type!: CategoryType;

  @Column('decimal', { nullable: true, precision: 10, scale: 2 })
  percentage!: number;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @ManyToOne(() => Branch, (branch) => branch.esb_records, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;

  @ManyToOne(() => FinancialCategory, (financial_category) => financial_category.esb_records, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'financial_category_id' })
  financial_category!: FinancialCategory;

  @OneToMany(() => ESBTransaction, (esb_transaction) => esb_transaction.esb_record)
  esb_transactions!: ESBTransaction[];
}
