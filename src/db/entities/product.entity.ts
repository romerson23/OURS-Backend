import type { TProduct } from '@src/types/product';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
  OneToOne
} from 'typeorm';
import { ProductCategory } from './product_category.entity';
import { Branch } from './branch.entity';
import { Promotion } from './promotion.entity';
import { SaleItem } from './sale_item.entity';
import { Inventory } from './inventory.entity';

@Entity({ name: 'products' })
export class Product implements TProduct {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  name!: string;

  @Column('varchar', { nullable: false, length: 20, unique: true })
  code!: string;

  @Column('decimal', { nullable: false })
  cost_of_goods_sold!: number;

  @Column('decimal', { nullable: false })
  selling_price!: number;

  @Column('text', { nullable: true })
  description!: string;

  @Column('varchar', { nullable: true })
  image!: string;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @ManyToOne(() => ProductCategory, (product_category) => product_category.products, {
    onDelete: 'RESTRICT'
  })
  @JoinColumn({ name: 'product_category_id' })
  product_category!: ProductCategory;

  @ManyToOne(() => Branch, (branch) => branch.products, {
    onDelete: 'RESTRICT'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;

  @OneToMany(() => Promotion, (promotion) => promotion.product)
  promotions!: Promotion[];

  @OneToMany(() => SaleItem, (sale_items) => sale_items.product)
  sale_items!: SaleItem[];

  @OneToOne(() => Inventory, (inventory) => inventory.product)
  inventory!: Inventory;
}
