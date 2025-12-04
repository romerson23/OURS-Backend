import { FinancialCategoryTypes } from '@src/types/financial-category';
import type { CategoryType, TFinancialCategory } from '@src/types/financial-category';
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
import { FinancialRecord } from './financial_record.entity';
import { Branch } from './branch.entity';
import { FinancialPercentage } from './financial_percentage.entity';
import { ESBRecord } from './esb_record.entity';

@Entity({ name: 'financial_categories' })
export class FinancialCategory implements TFinancialCategory {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  name!: string;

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

  @OneToMany(() => FinancialRecord, (financial_record) => financial_record.financial_category)
  financial_records!: FinancialRecord[];

  @OneToMany(() => FinancialPercentage, (financial_percentage) => financial_percentage.financial_category)
  financial_percentages!: FinancialPercentage[];

  @OneToMany(() => ESBRecord, (esb_record) => esb_record.financial_category)
  esb_records!: ESBRecord[];

  @ManyToOne(() => Branch, (branch) => branch.financial_categories, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;
}
