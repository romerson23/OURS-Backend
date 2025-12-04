import type { TProductCategory } from '@src/types/product-category';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn
} from 'typeorm';
import { Product } from './product.entity';
import { Branch } from './branch.entity';

@Entity({ name: 'product_categories' })
export class ProductCategory implements TProductCategory {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  name!: string;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @OneToMany(() => Product, (product) => product.product_category)
  products!: Product[];

  @ManyToOne(() => Branch, (branch) => branch.product_categories, {
    onDelete: 'RESTRICT'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;
}
