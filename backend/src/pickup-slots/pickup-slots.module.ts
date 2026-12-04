import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PickupSlot } from './pickup-slot.entity';
import { PickupSlotsService } from './pickup-slots.service';
import { PickupSlotsController } from './pickup-slots.controller';
import { Claim } from '../claims/claim.entity';

@Module({
  imports: [TypeOrmModule.forFeature([PickupSlot, Claim])],
  controllers: [PickupSlotsController],
  providers: [PickupSlotsService],
})
export class PickupSlotsModule {}
