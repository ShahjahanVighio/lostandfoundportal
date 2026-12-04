import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from 'typeorm';
import { Claim } from '../claims/claim.entity';
import { User } from '../users/user.entity';

@Entity('pickup_slots')
export class PickupSlot {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Claim, { onDelete: 'CASCADE' })
  claim: Claim;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: User;

  @Column()
  deskName: string;

  @Column({ type: 'timestamptz' })
  startTime: Date;

  @Column({ type: 'timestamptz' })
  endTime: Date;

  @Column({
    type: 'tstzrange',
    generatedType: 'STORED',
    asExpression: `tstzrange("startTime", "endTime", '[)')`,
    select: false,
  })
  slot_range: any;

  @CreateDateColumn()
  createdAt: Date;
}
