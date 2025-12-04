import type { TUser } from '@src/types/user';
import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  BeforeInsert,
  DeleteDateColumn,
  BeforeUpdate
} from 'typeorm';
import { UserRole } from './user_role.entity';
import bcrypt from 'bcrypt';
import type { Nullable } from '@src/types';
import { UserBranch } from './user_branch.entity';
import { AiChat } from './ai_chat.entity';

@Entity({ name: 'users' })
export class User implements TUser {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { nullable: false, length: 100 })
  username!: string;

  @Column('varchar', { nullable: false, length: 255 })
  password!: string;

  @Column('varchar', { nullable: false, unique: true, length: 100 })
  email!: string;

  @Column('varchar', { nullable: true, length: 100 })
  reset_password_token!: Nullable<string>;

  @Column('datetime', { nullable: true })
  reset_password_sent_at!: Nullable<Date>;

  @Column('boolean', { nullable: false, default: false })
  is_super_admin!: boolean;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @DeleteDateColumn()
  deleted_at?: Date;

  @OneToMany(() => UserRole, (user_role) => user_role.user)
  users_roles!: UserRole[];

  @OneToMany(() => UserBranch, (user_branch) => user_branch.user)
  users_branches!: UserBranch[];

  @OneToMany(() => AiChat, (aiChat) => aiChat.user)
  ai_chats!: AiChat[];

  @BeforeInsert()
  @BeforeUpdate()
  async hashPassword() {
    if (this.password && !this.password.startsWith('$2b$')) {
      const salt = await bcrypt.genSalt();
      this.password = await bcrypt.hash(this.password, salt);
    }
  }
}
