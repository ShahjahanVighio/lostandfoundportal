// src/found/found.entity.ts

import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, DeleteDateColumn, ManyToOne } from 'typeorm';
import { User } from '../users/user.entity';

@Entity()
export class FoundItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column()
  description: string;

  @Column()
  location: string;

  @Column({ default: 'Other' })
  category: string;

  @Column({ nullable: true })
  imageUrl: string;

  // YE LINE ADD KAREIN
  @Column({ default: 'found' })
  status: string; // 'found' or 'resolved'

  @Column({ default: false })
  isUrgent: boolean;

  @Column({ nullable: true })
  eventDate: string;

  @Column({ type: 'double precision', nullable: true })
  lat: number | null;

  @Column({ type: 'double precision', nullable: true })
  lng: number | null;

  @Column({ nullable: true, unique: true })
  deskTagCode: string;

  @Column({ nullable: true })
  thankYouNote: string;

  @Column({
    type: 'tsvector',
    generatedType: 'STORED',
    asExpression: `setweight(to_tsvector('english', coalesce(title, '')), 'A') || setweight(to_tsvector('english', coalesce(location, '')), 'B') || setweight(to_tsvector('english', coalesce(description, '')), 'C')`,
    select: false,
  })
  search_vector: any;

  @CreateDateColumn()
  createdAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date | null;

  @ManyToOne(() => User, (user) => user.foundItems)
  createdBy: User;
}