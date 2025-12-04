import { type TDailyEvent } from '@src/types/daily-event';
import { type DayOfWeek, daysOfWeek } from '@src/types/index';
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
import { Branch } from './branch.entity';

@Entity({ name: 'daily_events' })
export class DailyEvent implements TDailyEvent {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  name!: string;

  @Column({
    type: 'enum',
    enum: daysOfWeek,
    nullable: false
  })
  day_name!: DayOfWeek;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @ManyToOne(() => Branch, (branch) => branch.daily_events, {
    onDelete: 'RESTRICT'
  })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;
}
