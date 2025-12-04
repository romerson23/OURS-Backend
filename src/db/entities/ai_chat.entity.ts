import { CHAT_TYPE, type ChatType } from '@src/types/ai-chat';
import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from './user.entity';

@Entity({ name: 'ai_chats' })
export class AiChat {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({
    type: 'enum',
    enum: CHAT_TYPE,
    nullable: false
  })
  type!: ChatType;

  @Column({ type: 'text', nullable: false })
  message!: string;

  @CreateDateColumn()
  created_at!: Date;

  @ManyToOne(() => User, (user) => user.ai_chats, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;
}
