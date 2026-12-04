import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FoundItem } from './found.entity';
import { LostItem } from '../lost/lost.entity';
import { ItemImage } from '../items/item-image.entity';
import { WatchlistAlert } from '../watchlist/watchlist-alert.entity';
import { CreateFoundDto } from './dto/create-found.dto';
import { User, UserRole } from '../users/user.entity';
import { findFuzzyMatches, ItemFilterQuery, queryPaginatedItems } from '../common/utils/item-query.util';
import { deleteUploadedFile } from '../common/utils/upload.config';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class FoundService {
  constructor(
    @InjectRepository(FoundItem)
    private foundRepo: Repository<FoundItem>,
    @InjectRepository(LostItem)
    private lostRepo: Repository<LostItem>,
    @InjectRepository(ItemImage)
    private itemImageRepo: Repository<ItemImage>,
    @InjectRepository(WatchlistAlert)
    private watchlistRepo: Repository<WatchlistAlert>,
    private notificationsService: NotificationsService,
  ) {}

  // 1. Profile Page ke liye zaroori method (Missing tha)
  async findByUserId(userId: number) {
    return this.foundRepo.find({
      where: { createdBy: { id: userId } },
      relations: ['createdBy'],
      order: { createdAt: 'DESC' }
    });
  }

  // 2. Status Update
  async updateStatus(id: number, status: string) {
    if (!['found', 'resolved'].includes(status)) {
      throw new BadRequestException('Invalid status');
    }
    await this.findOne(id);
    await this.foundRepo.update(id, { status: status });
    return { 
      message: 'Status updated successfully', 
      itemId: id, 
      newStatus: status 
    };
  }

  async update(
    id: number,
    dto: Partial<CreateFoundDto>,
    user: { id: number; role: string },
    file?: Express.Multer.File,
  ) {
    const item = await this.findOne(id);
    if (item.createdBy?.id !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only edit your own reports');
    }
    if (item.status === 'resolved') {
      throw new BadRequestException('Resolved items cannot be edited');
    }

    if (dto.title !== undefined) item.title = dto.title;
    if (dto.description !== undefined) item.description = dto.description;
    if (dto.location !== undefined) item.location = dto.location;
    if (dto.category !== undefined) item.category = dto.category;
    if (dto.isUrgent !== undefined) {
      item.isUrgent = dto.isUrgent === true || dto.isUrgent === 'true';
    }
    if (dto.eventDate !== undefined) item.eventDate = dto.eventDate;
    if (dto.lat !== undefined) item.lat = dto.lat !== '' ? Number(dto.lat) : null;
    if (dto.lng !== undefined) item.lng = dto.lng !== '' ? Number(dto.lng) : null;
    if (file) {
      await deleteUploadedFile(item.imageUrl);
      item.imageUrl = file.filename;
    }

    return this.foundRepo.save(item);
  }

  async remove(id: number, user: { id: number; role: string }) {
    const item = await this.findOne(id);
    if (item.createdBy?.id !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only delete your own reports');
    }
    await this.foundRepo.softDelete(id);
    return { message: 'Found item moved to trash' };
  }

  async findMatches(id: number) {
    const foundItem = await this.findOne(id);
    return findFuzzyMatches(
      this.lostRepo,
      'lost',
      foundItem.title,
      foundItem.description,
      'lost',
    );
  }

  async predictRecovery(id: number) {
    const item = await this.findOne(id);
    const [row] = await this.foundRepo.query(
      `SELECT * FROM predict_recovery_likelihood($1, $2, $3, $4)`,
      [item.category, item.location, Boolean(item.imageUrl), Boolean(item.isUrgent)],
    );
    return row;
  }

  // 3. Create a new found item
  async create(dto: CreateFoundDto, user: User, files: Express.Multer.File[]) {
    const item = this.foundRepo.create({
      ...dto,
      category: dto.category || 'Other',
      isUrgent: dto.isUrgent === true || dto.isUrgent === 'true',
      lat: dto.lat !== undefined && dto.lat !== '' ? Number(dto.lat) : null,
      lng: dto.lng !== undefined && dto.lng !== '' ? Number(dto.lng) : null,
      createdBy: user,
      imageUrl: files[0] ? files[0].filename : undefined,
    });
    const saved = await this.foundRepo.save(item);

    if (files.length > 0) {
      await this.itemImageRepo.save(
        files.map((f, idx) =>
          this.itemImageRepo.create({
            itemType: 'found',
            itemId: saved.id,
            filename: f.filename,
            isPrimary: idx === 0,
          }),
        ),
      );
    }

    // Notify owners of matching active lost items
    const notifiedUserIds = new Set<number>();
    const matches = await this.findMatches(saved.id);
    for (const match of matches) {
      if (match.createdBy?.id && match.createdBy.id !== user.id) {
        notifiedUserIds.add(match.createdBy.id);
        await this.notificationsService.createForUser({
          userId: match.createdBy.id,
          type: 'match',
          message: `A newly reported found item ("${saved.title}") may match your lost post "${match.title}".`,
          itemType: 'found',
          itemId: saved.id,
        });
      }
    }

    // Notify Watchlist Alert subscribers
    const alerts = await this.watchlistRepo.find({ relations: ['user'] });
    for (const alert of alerts) {
      if (!alert.user?.id || alert.user.id === user.id || notifiedUserIds.has(alert.user.id)) {
        continue;
      }
      const kwMatch =
        !alert.keyword ||
        saved.title.toLowerCase().includes(alert.keyword.toLowerCase()) ||
        saved.description.toLowerCase().includes(alert.keyword.toLowerCase());
      const catMatch = !alert.category || alert.category === 'All' || saved.category === alert.category;
      const locMatch =
        !alert.location || saved.location.toLowerCase().includes(alert.location.toLowerCase());

      if (kwMatch && catMatch && locMatch) {
        notifiedUserIds.add(alert.user.id);
        await this.notificationsService.createForUser({
          userId: alert.user.id,
          type: 'match',
          message: `Watchlist alert: "${saved.title}" was just found at ${saved.location}!`,
          itemType: 'found',
          itemId: saved.id,
        });
      }
    }

    return saved;
  }

  getLeaderboard() {
    return this.foundRepo.query(`
      WITH helper_counts AS (
        SELECT
          u.id,
          u.name,
          u."avatarUrl" AS "avatarUrl",
          COUNT(f.id)::int AS found_count,
          COUNT(CASE WHEN f.status = 'resolved' THEN 1 END)::int AS resolved_count
        FROM users u
        INNER JOIN found_item f ON f."createdById" = u.id AND f."deletedAt" IS NULL
        GROUP BY u.id, u.name, u."avatarUrl"
      )
      SELECT
        id,
        name,
        "avatarUrl",
        found_count AS "foundCount",
        resolved_count AS "resolvedCount",
        DENSE_RANK() OVER (ORDER BY resolved_count DESC, found_count DESC)::int AS rank
      FROM helper_counts
      ORDER BY rank ASC, found_count DESC
      LIMIT 5
    `);
  }

  async addThankYouNote(id: number, note: string) {
    if (!note?.trim()) throw new BadRequestException('Thank-you note is required');
    const item = await this.findOne(id);
    if (item.status !== 'resolved') {
      throw new BadRequestException('Thank-you notes can only be added on recovered items');
    }
    await this.foundRepo.update(id, { thankYouNote: note.trim() });
    return { message: 'Thank-you note saved', thankYouNote: note.trim() };
  }

  async checkDuplicate(title: string) {
    const clean = title.trim();
    if (clean.length < 3) return [];
    return this.foundRepo
      .createQueryBuilder('found')
      .select(['found.id', 'found.title', 'found.location', 'found.createdAt'])
      .where('found.status = :status', { status: 'found' })
      .andWhere('similarity(found.title, :clean) > 0.45', { clean })
      .orderBy('similarity(found.title, :clean)', 'DESC')
      .limit(3)
      .getMany();
  }

  // 4. Find all found items
  async findAll(query: ItemFilterQuery = {}) {
    return queryPaginatedItems(this.foundRepo, 'found', query);
  }

  // 5. Find Single Item by ID
  async findOne(id: number) {
    const item = await this.foundRepo.findOne({
      where: { id },
      relations: ['createdBy'],
    });
    
    if (!item) {
      throw new NotFoundException(`Found item with ID ${id} not found`);
    }

    const gallery = await this.itemImageRepo.find({
      where: { itemType: 'found', itemId: id },
      order: { isPrimary: 'DESC', id: 'ASC' },
    });
    const images =
      gallery.length > 0
        ? gallery.map((g) => g.filename)
        : item.imageUrl
        ? [item.imageUrl]
        : [];

    return { ...item, images };
  }
}