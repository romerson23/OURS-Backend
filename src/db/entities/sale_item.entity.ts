import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn
} from 'typeorm';
import { Product } from './product.entity';
import { Sale } from './sale.entity';
import { Promotion } from './promotion.entity';

@Entity({ name: 'sale_items' })
export class SaleItem {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('int', { nullable: false })
  product_quantity!: number;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @ManyToOne(() => Product, (product) => product.sale_items, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product!: Product;

  @ManyToOne(() => Sale, (sale) => sale.sale_items, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'sale_id' })
  sale!: Sale;

  @ManyToOne(() => Promotion, (promotion) => promotion.sale_items, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'promotion_id' })
  promotion!: Promotion;
}
