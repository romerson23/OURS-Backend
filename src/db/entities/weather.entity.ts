import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Branch } from './branch.entity';

@Entity({ name: 'weathers' })
export class Weather {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('date', { nullable: false })
  date!: Date;

  @Column('varchar', { nullable: false, length: 255 })
  description!: string;

  @Column('varchar', { nullable: false, length: 100 })
  tz_id!: string;

  @Column('decimal', { nullable: false, precision: 10, scale: 2 })
  maxtemp_c!: number;

  @Column('decimal', { nullable: false, precision: 10, scale: 2 })
  mintemp_c!: number;

  @Column('decimal', { nullable: false, precision: 10, scale: 2 })
  avgtemp_c!: number;

  @ManyToOne(() => Branch, (branch) => branch.financial_transactions, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;
}
