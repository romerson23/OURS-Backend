import type { TBranch } from '@src/types/branch';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  DeleteDateColumn
} from 'typeorm';
import { Store } from './store.entity';
import { FinancialTransaction } from './financial_transaction.entity';
import { ProductCategory } from './product_category.entity';
import { Product } from './product.entity';
import { Promotion } from './promotion.entity';
import { Sale } from './sale.entity';
import { FinancialRecord } from './financial_record.entity';
import { Supplier } from './supplier.entity';
import { Inventory } from './inventory.entity';
import { DailyEvent } from './daily_event.entity';
import { ReportReceiver } from './report_receiver.entity';
import { UserBranch } from './user_branch.entity';
import { FinancialCategory } from './financial_category.entity';
import { FinancialPercentage } from './financial_percentage.entity';
import { ESBRecord } from './esb_record.entity';
import { ESBTransaction } from './esb_transaction.entity';
import { Weather } from './weather.entity';

@Entity({ name: 'branches' })
export class Branch implements TBranch {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  name!: string;

  @Column('varchar', {
    nullable: false,
    length: '100'
  })
  esb_account_code!: string;

  @Column('varchar', { nullable: false, length: 100 })
  esb_branch_code!: string;

  @Column('varchar', { nullable: false, length: 100 })
  esb_branch_name!: string;

  @Column('decimal', { precision: 10, scale: 7, nullable: false })
  latitude!: number;

  @Column('decimal', { precision: 10, scale: 7, nullable: false })
  longitude!: number;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @OneToMany(() => Store, (store) => store.branch)
  stores!: Store[];

  @OneToMany(() => FinancialTransaction, (financial_transaction) => financial_transaction.branch)
  financial_transactions!: FinancialTransaction[];

  @OneToMany(() => ProductCategory, (product_category) => product_category.branch)
  product_categories!: ProductCategory[];

  @OneToMany(() => Product, (product) => product.branch)
  products!: Product[];

  @OneToMany(() => Promotion, (promotion) => promotion.branch)
  promotions!: Promotion[];

  @OneToMany(() => Sale, (sale) => sale.branch)
  sales!: Sale[];

  @OneToMany(() => FinancialRecord, (financial_record) => financial_record.branch)
  financial_records!: FinancialRecord[];

  @OneToMany(() => Supplier, (supplier) => supplier.branch)
  suppliers!: Supplier[];

  @OneToMany(() => Inventory, (inventory) => inventory.branch)
  inventories!: Inventory[];

  @OneToMany(() => DailyEvent, (daily_event) => daily_event.branch)
  daily_events!: DailyEvent[];

  @OneToMany(() => UserBranch, (user_branch) => user_branch.branch)
  users_branches!: UserBranch[];

  @OneToMany(() => ReportReceiver, (report_receiver) => report_receiver.branch)
  report_receivers!: ReportReceiver[];

  @OneToMany(() => FinancialCategory, (financial_category) => financial_category.branch)
  financial_categories!: FinancialCategory[];

  @OneToMany(() => FinancialPercentage, (financial_percentage) => financial_percentage.branch)
  financial_percentages!: FinancialPercentage[];

  @OneToMany(() => ESBRecord, (esb_record) => esb_record.branch)
  esb_records!: ESBRecord[];

  @OneToMany(() => ESBTransaction, (esb_transaction) => esb_transaction.branch)
  esb_transactions!: ESBTransaction[];

  @OneToMany(() => Weather, (weather) => weather.branch)
  weathers!: Weather;
}
