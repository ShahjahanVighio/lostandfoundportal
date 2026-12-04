import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Bookmark } from './bookmark.entity';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';

@Injectable()
export class BookmarksService {
  constructor(
    @InjectRepository(Bookmark)
    private bookmarkRepo: Repository<Bookmark>,
    @InjectRepository(LostItem)
    private lostRepo: Repository<LostItem>,
    @InjectRepository(FoundItem)
    private foundRepo: Repository<FoundItem>,
  ) {}

  async toggle(userId: number, itemType: 'lost' | 'found', itemId: number) {
    const existing = await this.bookmarkRepo.findOne({
      where: { user: { id: userId }, itemType, itemId },
    });
    if (existing) {
      await this.bookmarkRepo.delete(existing.id);
      return { bookmarked: false };
    }
    const created = this.bookmarkRepo.create({
      user: { id: userId } as any,
      itemType,
      itemId,
    });
    await this.bookmarkRepo.save(created);
    return { bookmarked: true };
  }

  async isBookmarked(userId: number, itemType: 'lost' | 'found', itemId: number) {
    const existing = await this.bookmarkRepo.findOne({
      where: { user: { id: userId }, itemType, itemId },
    });
    return { bookmarked: Boolean(existing) };
  }

  async findMyBookmarks(userId: number) {
    const bookmarks = await this.bookmarkRepo.find({
      where: { user: { id: userId } },
      order: { createdAt: 'DESC' },
    });

    const enriched = await Promise.all(
      bookmarks.map(async (b) => {
        const item =
          b.itemType === 'lost'
            ? await this.lostRepo.findOne({ where: { id: b.itemId }, relations: ['createdBy'] })
            : await this.foundRepo.findOne({ where: { id: b.itemId }, relations: ['createdBy'] });
        if (!item) return null;
        return {
          bookmarkId: b.id,
          itemType: b.itemType,
          itemId: b.itemId,
          item,
          savedAt: b.createdAt,
        };
      }),
    );

    return enriched.filter(Boolean);
  }
}
