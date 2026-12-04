import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('item_images')
export class ItemImage {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  itemType: 'lost' | 'found';

  @Column()
  itemId: number;

  @Column()
  filename: string;

  @Column({ default: false })
  isPrimary: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
