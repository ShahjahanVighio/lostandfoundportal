import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { User } from '../users/user.entity';
import { MarketplaceItem } from './marketplace.entity';

@Entity('marketplace_ratings')
@Unique(['listing', 'rater'])
export class MarketplaceRating {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => MarketplaceItem, { onDelete: 'CASCADE' })
  listing: MarketplaceItem;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  targetUser: User;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  rater: User;

  @Column({ type: 'int' })
  stars: number;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
