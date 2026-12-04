import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WatchlistAlert } from './watchlist-alert.entity';

@Injectable()
export class WatchlistService {
  constructor(
    @InjectRepository(WatchlistAlert)
    private alertRepo: Repository<WatchlistAlert>,
  ) {}

  create(
    userId: number,
    body: { keyword?: string; category?: string; location?: string },
  ) {
    if (!body.keyword?.trim() && !body.category?.trim() && !body.location?.trim()) {
      throw new BadRequestException('Provide at least a keyword, category, or location');
    }
    const alert = this.alertRepo.create({
      user: { id: userId } as any,
      keyword: body.keyword?.trim() || undefined,
      category: body.category?.trim() || undefined,
      location: body.location?.trim() || undefined,
    });
    return this.alertRepo.save(alert);
  }

  findMine(userId: number) {
    return this.alertRepo.find({
      where: { user: { id: userId } },
      order: { createdAt: 'DESC' },
    });
  }

  async remove(id: number, userId: number) {
    const result = await this.alertRepo.delete({ id, user: { id: userId } });
    if (!result.affected) throw new NotFoundException('Watchlist alert not found');
    return { message: 'Watchlist alert deleted' };
  }
}
