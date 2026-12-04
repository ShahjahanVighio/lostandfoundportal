import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FoundItem } from './found.entity';
import { LostItem } from '../lost/lost.entity';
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
  async create(dto: CreateFoundDto, user: User, file: Express.Multer.File) {
    const item = this.foundRepo.create({
      ...dto,
      category: dto.category || 'Other',
      isUrgent: dto.isUrgent === true || dto.isUrgent === 'true',
      lat: dto.lat !== undefined && dto.lat !== '' ? Number(dto.lat) : null,
      lng: dto.lng !== undefined && dto.lng !== '' ? Number(dto.lng) : null,
      createdBy: user,
      imageUrl: file ? file.filename : undefined,
    });
    const saved = await this.foundRepo.save(item);

    // Notify owners of matching active lost items
    const matches = await this.findMatches(saved.id);
    for (const match of matches) {
      if (match.createdBy?.id && match.createdBy.id !== user.id) {
        await this.notificationsService.createForUser({
          userId: match.createdBy.id,
          type: 'match',
          message: `A newly reported found item ("${saved.title}") may match your lost post "${match.title}".`,
          itemType: 'found',
          itemId: saved.id,
        });
      }
    }

    return saved;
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
    
    return item;
  }
}