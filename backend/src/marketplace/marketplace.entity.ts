import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

export type MarketplaceListingType = 'sell' | 'buy';
export type MarketplaceStatus = 'available' | 'reserved' | 'sold' | 'fulfilled';

@Entity('marketplace_items')
export class MarketplaceItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', default: 'sell' })
  listingType: MarketplaceListingType;

  @Column()
  title: string;

  @Column('text')
  description: string;

  @Column({ type: 'int', nullable: true })
  price: number | null;

  @Column({ default: false })
  isNegotiable: boolean;

  @Column()
  category: string;

  @Column({ type: 'varchar', nullable: true })
  condition: string | null;

  @Column({ default: 'Campus' })
  location: string;

  @Column({ type: 'varchar', default: 'available' })
  status: MarketplaceStatus;

  @Column({ type: 'varchar', nullable: true })
  imageUrl: string | null;

  @Column('simple-array', { nullable: true })
  imageUrls: string[];

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  createdBy: User;

  @CreateDateColumn()
  createdAt: Date;
}
