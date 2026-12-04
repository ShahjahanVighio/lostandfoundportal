import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { PickupSlot } from './pickup-slot.entity';
import { Claim, ClaimStatus } from '../claims/claim.entity';

@Injectable()
export class PickupSlotsService {
  constructor(
    @InjectRepository(PickupSlot)
    private slotRepo: Repository<PickupSlot>,
    private dataSource: DataSource,
  ) {}

  /**
   * Books a campus desk pickup slot inside a SERIALIZABLE transaction
   * with automatic retry on serialization/deadlock errors (40001 / 40P01).
   * PostgreSQL's EXCLUDE USING gist constraint enforces non-overlapping slots.
   */
  async bookSlot(
    userId: number,
    body: { claimId: number; deskName: string; startTime: string; endTime: string },
  ) {
    const start = new Date(body.startTime);
    const end = new Date(body.endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      throw new BadRequestException('End time must be after start time');
    }

    const maxRetries = 3;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.dataSource.transaction('SERIALIZABLE', async (manager) => {
          const claim = await manager.findOne(Claim, {
            where: { id: Number(body.claimId) },
            relations: ['user'],
          });

          if (!claim) throw new NotFoundException('Claim not found');
          if (claim.user?.id !== userId) {
            throw new ForbiddenException('You can only book a pickup for your own claim');
          }
          if (claim.status !== ClaimStatus.APPROVED) {
            throw new BadRequestException('Claim must be approved before booking pickup');
          }

          const existingForClaim = await manager.findOne(PickupSlot, {
            where: { claim: { id: claim.id } },
          });
          if (existingForClaim) {
            throw new ConflictException('Pickup slot already booked for this claim');
          }

          const slot = manager.create(PickupSlot, {
            claim,
            user: { id: userId } as any,
            deskName: body.deskName.trim(),
            startTime: start,
            endTime: end,
          });
          return await manager.save(PickupSlot, slot);
        });
      } catch (err: any) {
        const pgCode = err?.code || err?.driverError?.code;
        if ((pgCode === '40001' || pgCode === '40P01') && attempt < maxRetries) {
          continue; // Retry serialization/deadlock failure
        }
        if (pgCode === '23P01') {
          throw new ConflictException(
            'This pickup time slot overlaps with an existing booking at this desk',
          );
        }
        throw err;
      }
    }
  }

  findByClaim(claimId: number) {
    return this.slotRepo.findOne({
      where: { claim: { id: claimId } },
      relations: ['claim', 'user'],
    });
  }

  findMySlots(userId: number) {
    return this.slotRepo.find({
      where: { user: { id: userId } },
      relations: ['claim'],
      order: { startTime: 'ASC' },
    });
  }
}
