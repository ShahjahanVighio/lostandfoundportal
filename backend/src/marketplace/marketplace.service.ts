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
import { User, UserRole } from '../users/user.entity';

@Injectable()
export class MarketplaceService {
  constructor(
    @InjectRepository(MarketplaceItem)
    private readonly repo: Repository<MarketplaceItem>,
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
}
