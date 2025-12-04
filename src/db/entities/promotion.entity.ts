import type { TPromotion, PromotionType, PromotionStatus } from '@src/types/promotion';
import { PROMOTION_TYPES, PROMOTION_STATUS } from '@src/types/promotion';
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
import { Product } from './product.entity';
import { SaleItem } from './sale_item.entity';

@Entity({ name: 'promotions' })
export class Promotion implements TPromotion {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('decimal', { nullable: false })
  price!: number;

  @Column('timestamp', { nullable: false })
  start_date!: Date;

  @Column('timestamp', { nullable: false })
  end_date!: Date;

  @Column({
    type: 'enum',
    enum: PROMOTION_TYPES,
    nullable: false
  })
  type!: PromotionType;

  @Column({
    type: 'enum',
    enum: PROMOTION_STATUS,
    nullable: false
  })
  status!: PromotionStatus;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @ManyToOne(() => Product, (product) => product.promotions, {
    onDelete: 'RESTRICT'
  })
  @JoinColumn({ name: 'product_id' })
  product!: Product;

  @ManyToOne(() => Branch, (branch) => branch.promotions, {
    onDelete: 'RESTRICT'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;

  @OneToMany(() => SaleItem, (sale_items) => sale_items.promotion)
  sale_items!: SaleItem[];
}
