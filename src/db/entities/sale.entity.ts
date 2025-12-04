import type { PaymentStatus, TSale } from '@src/types/sale';
import { PaymentStatusTypes } from '@src/types/sale';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn
} from 'typeorm';
import { Branch } from './branch.entity';
import { SaleItem } from './sale_item.entity';

@Entity({ name: 'sales' })
export class Sale implements TSale {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, unique: true, length: 20 })
  reference_number!: string;

  @Column('varchar', { nullable: false, length: 100 })
  customer!: string;

  @Column('timestamp', { nullable: false })
  date!: Date;

  @Column({
    type: 'enum',
    enum: PaymentStatusTypes,
    nullable: false
  })
  payment_status!: PaymentStatus;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @ManyToOne(() => Branch, (branch) => branch.sales, {
    onDelete: 'RESTRICT'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;

  @OneToMany(() => SaleItem, (sale_items) => sale_items.sale)
  sale_items!: SaleItem[];
}
