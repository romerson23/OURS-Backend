import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn
} from 'typeorm';
import { FinancialCategory } from './financial_category.entity';
import { Branch } from './branch.entity';

@Entity({ name: 'financial_percentages' })
export class FinancialPercentage {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  name!: string;

  @Column('decimal', { nullable: true, precision: 10, scale: 2 })
  percentage!: number;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @ManyToOne(() => FinancialCategory, (financial_category) => financial_category.financial_percentages, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'financial_category_id' })
  financial_category!: FinancialCategory;

  @ManyToOne(() => Branch, (branch) => branch.financial_percentages, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;
}
