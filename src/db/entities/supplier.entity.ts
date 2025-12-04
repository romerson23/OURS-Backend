import type { TSupplier } from '@src/types/supplier';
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

@Entity({ name: 'suppliers' })
export class Supplier implements TSupplier {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  name!: string;

  @Column('varchar', { nullable: false, length: 50 })
  website!: string;

  @Column('varchar', { nullable: false, length: 100 })
  address!: string;

  @Column('varchar', { nullable: false, length: 20 })
  contact!: string;

  @Column('varchar', { nullable: false, length: 50 })
  email!: string;

  @Column('varchar', { nullable: true, length: 50 })
  note!: string;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @ManyToOne(() => Branch, (branch) => branch.suppliers, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch;
}
