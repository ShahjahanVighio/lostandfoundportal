import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Claim, ClaimStatus } from './claim.entity';
import { CreateClaimDto } from './dto/create-claim.dto';
import { User } from '../users/user.entity';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ClaimsService {
  constructor(
    @InjectRepository(Claim)
    private claimRepo: Repository<Claim>,
    @InjectRepository(LostItem)
    private lostRepo: Repository<LostItem>,
    @InjectRepository(FoundItem)
    private foundRepo: Repository<FoundItem>,
    private notificationsService: NotificationsService,
  ) {}

  generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  async create(dto: CreateClaimDto, user: User) {
    const targetItem =
      dto.itemType === 'lost'
        ? await this.lostRepo.findOne({ where: { id: dto.itemId }, relations: ['createdBy'] })
        : await this.foundRepo.findOne({ where: { id: dto.itemId }, relations: ['createdBy'] });

    if (!targetItem) {
      throw new NotFoundException(`${dto.itemType} item not found`);
    }
    if (targetItem.status === 'resolved') {
      throw new BadRequestException('This item is already resolved');
    }

    const existing = await this.claimRepo.findOne({
      where: {
        user: { id: user.id },
        itemId: dto.itemId,
        itemType: dto.itemType,
      },
      order: { createdAt: 'DESC' },
    });

    if (existing && existing.status === ClaimStatus.PENDING) {
      return existing;
    }

    const otp = this.generateOtp();

    const claim = this.claimRepo.create({
      user,
      itemId: dto.itemId,
      itemType: dto.itemType,
      otp,
    });

    console.log('OTP:', otp);

    const saved = await this.claimRepo.save(claim);

    if (targetItem.createdBy?.id && targetItem.createdBy.id !== user.id) {
      await this.notificationsService.createForUser({
        userId: targetItem.createdBy.id,
        type: 'claim',
        message: `Someone submitted a claim on your ${dto.itemType} item "${targetItem.title}".`,
        itemType: dto.itemType,
        itemId: dto.itemId,
      });
    }

    return saved;
  }

  async findByUser(userId: number) {
    const claims = await this.claimRepo.find({
      where: { user: { id: userId } },
      order: { createdAt: 'DESC' },
    });

    return Promise.all(
      claims.map(async (claim) => {
        const item =
          claim.itemType === 'lost'
            ? await this.lostRepo.findOne({ where: { id: claim.itemId } })
            : await this.foundRepo.findOne({ where: { id: claim.itemId } });
        return {
          ...claim,
          itemTitle: item?.title ?? `#${claim.itemId}`,
          itemLocation: item?.location ?? '',
          itemStatus: item?.status ?? 'unknown',
        };
      }),
    );
  }

  findByUserAndItem(userId: number, itemType: 'lost' | 'found', itemId: number) {
    return this.claimRepo.findOne({
      where: { user: { id: userId }, itemType, itemId },
      order: { createdAt: 'DESC' },
    });
  }

  findAll() {
    return this.claimRepo.find({ order: { createdAt: 'DESC' } });
  }

  updateStatus(id: number, status: ClaimStatus) {
    return this.claimRepo.update(id, { status });
  }
}
