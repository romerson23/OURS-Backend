import type { TInventory } from '@src/types/inventory';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn
} from 'typeorm';
import { Branch } from './branch.entity';
import { Product } from './product.entity';

@Entity({ name: 'inventories' })
export class Inventory implements TInventory {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('smallint', { nullable: false })
  stock!: number;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @OneToOne(() => Product, (product) => product.inventory, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product!: Product;

  @ManyToOne(() => Branch, (branch) => branch.inventories, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;
}
