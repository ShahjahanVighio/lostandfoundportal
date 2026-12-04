// src/lost/lost.entity.ts

import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, DeleteDateColumn, ManyToOne } from 'typeorm';
import { User } from '../users/user.entity';

@Entity()
export class LostItem {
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
  @Column({ default: 'lost' }) 
  status: string; // 'lost' or 'resolved'

  @Column({ default: false })
  isUrgent: boolean;

  @Column({ nullable: true })
  eventDate: string;

  @CreateDateColumn()
  createdAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date | null;

  @ManyToOne(() => User, (user) => user.lostItems)
  createdBy: User;
}