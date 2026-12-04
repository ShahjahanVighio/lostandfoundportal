import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from 'typeorm';
import { Conversation } from './conversation.entity';
import { User } from '../users/user.entity';

@Entity('direct_messages')
export class DirectMessage {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Conversation, { onDelete: 'CASCADE' })
  conversation: Conversation;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  sender: User;

  @Column({ type: 'text', nullable: true })
  text: string | null;

  @Column({ type: 'text', nullable: true })
  attachmentUrl: string | null;

  @Column({ type: 'varchar', nullable: true })
  attachmentType: 'image' | 'audio' | 'file' | null;

  @Column({ type: 'text', nullable: true })
  attachmentName: string | null;

  @Column({ type: 'varchar', nullable: true })
  reaction: string | null;

  @ManyToOne(() => DirectMessage, { nullable: true, onDelete: 'SET NULL' })
  replyTo: DirectMessage | null;

  @Column({ default: false })
  isRead: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
