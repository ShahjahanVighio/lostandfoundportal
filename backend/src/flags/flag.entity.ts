import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

@Entity('flags')
export class Flag {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE', eager: true })
  user: User;

  @Column()
  itemType: 'lost' | 'found';

  @Column()
  itemId: number;

  @Column()
  reason: string;

  @Column({ default: 'pending' })
  status: 'pending' | 'reviewed' | 'dismissed';

  @CreateDateColumn()
  createdAt: Date;
}
