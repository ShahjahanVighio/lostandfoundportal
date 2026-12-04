import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

@Entity('conversations')
export class Conversation {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  user1: User;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  user2: User;

  @Column({ type: 'varchar', nullable: true })
  itemType: 'lost' | 'found' | 'marketplace' | null;

  @Column({ type: 'int', nullable: true })
  itemId: number | null;

  @Column({ type: 'text', nullable: true })
  itemTitle: string | null;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  lastMessageAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}
