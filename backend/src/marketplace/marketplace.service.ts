import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  MarketplaceItem,
  MarketplaceListingType,
  MarketplaceStatus,
} from './marketplace.entity';
import { MarketplaceRating } from './marketplace-rating.entity';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';
import { User, UserRole } from '../users/user.entity';

@Injectable()
export class MarketplaceService {
  constructor(
    @InjectRepository(MarketplaceItem)
    private readonly repo: Repository<MarketplaceItem>,
    @InjectRepository(MarketplaceRating)
    private readonly ratingRepo: Repository<MarketplaceRating>,
    @InjectRepository(LostItem)
    private readonly lostRepo: Repository<LostItem>,
    @InjectRepository(FoundItem)
    private readonly foundRepo: Repository<FoundItem>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async create(
    body: {
      listingType?: MarketplaceListingType;
      title: string;
      description: string;
      price?: number | string;
      isNegotiable?: boolean | string;
      category: string;
      condition?: string;
      location?: string;
    },
    files: Express.Multer.File[],
    user: User,
  ) {
    if (!body.title?.trim() || !body.description?.trim() || !body.category?.trim()) {
      throw new BadRequestException('Title, description, and category are required');
    }

    const listingType: MarketplaceListingType =
      body.listingType === 'buy' ? 'buy' : 'sell';

    const parsedPrice =
      body.price !== undefined && body.price !== null && String(body.price).trim() !== ''
        ? Math.max(0, Math.round(Number(body.price)))
        : null;

    const imagePaths = (files || []).map((f) => `/uploads/${f.filename}`);

    const item = this.repo.create({
      listingType,
      title: body.title.trim(),
      description: body.description.trim(),
      price: Number.isNaN(parsedPrice as number) ? null : parsedPrice,
      isNegotiable: body.isNegotiable === true || body.isNegotiable === 'true',
      category: body.category.trim(),
      condition: body.condition?.trim() || null,
      location: body.location?.trim() || 'Campus',
      status: 'available',
      imageUrl: imagePaths[0] || null,
      imageUrls: imagePaths,
      createdBy: user,
    });

    return this.repo.save(item);
  }

  async findAll(query: {
    listingType?: string;
    category?: string;
    status?: string;
    search?: string;
    minPrice?: string;
    maxPrice?: string;
  }) {
    const qb = this.repo
      .createQueryBuilder('item')
      .leftJoinAndSelect('item.createdBy', 'createdBy')
      .orderBy('item.createdAt', 'DESC');

    if (query.listingType === 'sell' || query.listingType === 'buy') {
      qb.andWhere('item.listingType = :listingType', {
        listingType: query.listingType,
      });
    }
    if (query.category && query.category !== 'All') {
      qb.andWhere('item.category = :category', { category: query.category });
    }
    if (query.status && query.status !== 'All') {
      qb.andWhere('item.status = :status', { status: query.status });
    }
    if (query.search?.trim()) {
      const s = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(item.title) LIKE :s OR LOWER(item.description) LIKE :s OR LOWER(item.location) LIKE :s)',
        { s },
      );
    }
    if (query.minPrice !== undefined && query.minPrice !== '') {
      const min = Number(query.minPrice);
      if (!Number.isNaN(min)) {
        qb.andWhere('item.price >= :min', { min });
      }
    }
    if (query.maxPrice !== undefined && query.maxPrice !== '') {
      const max = Number(query.maxPrice);
      if (!Number.isNaN(max)) {
        qb.andWhere('item.price <= :max', { max });
      }
    }

    return qb.getMany();
  }

  async findByUser(userId: number) {
    return this.repo.find({
      where: { createdBy: { id: userId } },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: number) {
    const item = await this.repo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Marketplace listing not found');
    return item;
  }

  async updateStatus(id: number, status: MarketplaceStatus, user: User) {
    if (!['available', 'reserved', 'sold', 'fulfilled'].includes(status)) {
      throw new BadRequestException('Invalid status');
    }
    const item = await this.findOne(id);
    if (item.createdBy?.id !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only update your own listing');
    }
    item.status = status;
    return this.repo.save(item);
  }

  async remove(id: number, user: User) {
    const item = await this.findOne(id);
    if (item.createdBy?.id !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only delete your own listing');
    }
    await this.repo.remove(item);
    return { deleted: true, id };
  }

  async rateListing(
    listingId: number,
    rater: User,
    body: { stars: number; comment?: string },
  ) {
    const stars = Math.round(Number(body.stars));
    if (Number.isNaN(stars) || stars < 1 || stars > 5) {
      throw new BadRequestException('Rating stars must be between 1 and 5');
    }
    const listing = await this.findOne(listingId);
    if (!listing.createdBy?.id) {
      throw new NotFoundException('Listing owner not found');
    }
    if (listing.createdBy.id === rater.id) {
      throw new BadRequestException('You cannot rate your own listing');
    }

    let rating = await this.ratingRepo.findOne({
      where: { listing: { id: listing.id }, rater: { id: rater.id } },
    });
    if (rating) {
      rating.stars = stars;
      rating.comment = body.comment?.trim() || null;
    } else {
      rating = this.ratingRepo.create({
        listing,
        targetUser: listing.createdBy,
        rater,
        stars,
        comment: body.comment?.trim() || null,
      });
    }
    return this.ratingRepo.save(rating);
  }

  async getUserRatings(userId: number) {
    const ratings = await this.ratingRepo.find({
      where: { targetUser: { id: userId } },
      order: { createdAt: 'DESC' },
    });
    const ratingCount = ratings.length;
    const averageRating =
      ratingCount > 0
        ? Number(
            (
              ratings.reduce((acc, r) => acc + r.stars, 0) / ratingCount
            ).toFixed(1),
          )
        : 0;
    return { averageRating, ratingCount, ratings };
  }

  async getPublicProfile(userId: number) {
    const target = await this.userRepo.findOne({ where: { id: userId } });
    if (!target) throw new NotFoundException('User not found');

    const [lostItems, foundItems, marketplaceItems, ratingInfo] =
      await Promise.all([
        this.lostRepo.find({
          where: { createdBy: { id: userId } },
          order: { createdAt: 'DESC' },
        }),
        this.foundRepo.find({
          where: { createdBy: { id: userId } },
          order: { createdAt: 'DESC' },
        }),
        this.repo.find({
          where: { createdBy: { id: userId } },
          order: { createdAt: 'DESC' },
        }),
        this.getUserRatings(userId),
      ]);

    const resolvedCount =
      lostItems.filter((i) => i.status === 'resolved').length +
      foundItems.filter((i) => i.status === 'resolved').length;

    const badges: string[] = [];
    if (foundItems.length >= 1) badges.push('Campus Helper');
    if (resolvedCount >= 3) badges.push('Top Recoverer');
    if (marketplaceItems.length >= 1) badges.push('Marketplace Member');
    if (ratingInfo.averageRating >= 4.5 && ratingInfo.ratingCount >= 2) {
      badges.push('Trusted Trader');
    }

    return {
      user: {
        id: target.id,
        name: target.name,
        bio: target.bio || null,
        avatarUrl: target.avatarUrl || null,
        createdAt: target.createdAt,
      },
      badges,
      stats: {
        lostCount: lostItems.length,
        foundCount: foundItems.length,
        resolvedCount,
        marketplaceCount: marketplaceItems.length,
        averageRating: ratingInfo.averageRating,
        ratingCount: ratingInfo.ratingCount,
      },
      lostItems,
      foundItems,
      marketplaceItems,
      ratings: ratingInfo.ratings,
    };
  }
}
