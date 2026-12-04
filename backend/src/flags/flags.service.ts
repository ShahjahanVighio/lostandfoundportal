import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Flag } from './flag.entity';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';

@Injectable()
export class FlagsService {
  constructor(
    @InjectRepository(Flag)
    private flagRepo: Repository<Flag>,
    @InjectRepository(LostItem)
    private lostRepo: Repository<LostItem>,
    @InjectRepository(FoundItem)
    private foundRepo: Repository<FoundItem>,
  ) {}

  async create(
    userId: number,
    body: { itemType: 'lost' | 'found'; itemId: number; reason: string },
  ) {
    if (!['lost', 'found'].includes(body.itemType)) {
      throw new BadRequestException('Invalid itemType');
    }
    if (!body.reason?.trim()) {
      throw new BadRequestException('Reason is required');
    }

    const item =
      body.itemType === 'lost'
        ? await this.lostRepo.findOne({ where: { id: Number(body.itemId) } })
        : await this.foundRepo.findOne({ where: { id: Number(body.itemId) } });
    if (!item) throw new NotFoundException('Item not found');

    try {
      const flag = this.flagRepo.create({
        user: { id: userId } as any,
        itemType: body.itemType,
        itemId: Number(body.itemId),
        reason: body.reason.trim(),
      });
      return await this.flagRepo.save(flag);
    } catch (err: any) {
      if ((err?.code || err?.driverError?.code) === '23505') {
        throw new ConflictException('You have already flagged this post');
      }
      throw err;
    }
  }

  async findAllForAdmin() {
    const flags = await this.flagRepo.find({ order: { createdAt: 'DESC' } });
    return Promise.all(
      flags.map(async (f) => {
        const item =
          f.itemType === 'lost'
            ? await this.lostRepo.findOne({ where: { id: f.itemId } })
            : await this.foundRepo.findOne({ where: { id: f.itemId } });
        return {
          ...f,
          itemTitle: item?.title ?? `#${f.itemId} (Removed)`,
        };
      }),
    );
  }

  async updateStatus(id: number, status: 'reviewed' | 'dismissed') {
    if (!['reviewed', 'dismissed'].includes(status)) {
      throw new BadRequestException('Invalid flag status');
    }
    const flag = await this.flagRepo.findOne({ where: { id } });
    if (!flag) throw new NotFoundException('Flag not found');
    flag.status = status;
    return this.flagRepo.save(flag);
  }
}
