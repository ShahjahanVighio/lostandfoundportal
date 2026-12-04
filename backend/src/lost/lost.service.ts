import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LostItem } from './lost.entity';
import { FoundItem } from '../found/found.entity';
import { CreateLostDto } from './dto/create-lost.dto';
import { User, UserRole } from '../users/user.entity';
import { findFuzzyMatches, ItemFilterQuery, queryPaginatedItems } from '../common/utils/item-query.util';
import { deleteUploadedFile } from '../common/utils/upload.config';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class LostService {
  constructor(
    @InjectRepository(LostItem)
    private lostRepo: Repository<LostItem>,
    @InjectRepository(FoundItem)
    private foundRepo: Repository<FoundItem>,
    private notificationsService: NotificationsService,
  ) {}

  // STATUS UPDATE METHOD (Fix: lostRepo use kiya hai)
  async updateStatus(id: number, status: string) {
    if (!['lost', 'resolved'].includes(status)) {
      throw new BadRequestException('Invalid status');
    }
    await this.findOne(id); // Check if exists
    await this.lostRepo.update(id, { status: status });
    return { message: 'Status updated successfully', id, status };
  }

  async update(
    id: number,
    dto: Partial<CreateLostDto>,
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

    return this.lostRepo.save(item);
  }

  async remove(id: number, user: { id: number; role: string }) {
    const item = await this.findOne(id);
    if (item.createdBy?.id !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only delete your own reports');
    }
    await this.lostRepo.softDelete(id);
    return { message: 'Lost item moved to trash' };
  }

  async findMatches(id: number) {
    const lostItem = await this.findOne(id);
    return findFuzzyMatches(
      this.foundRepo,
      'found',
      lostItem.title,
      lostItem.description,
      'found',
    );
  }

  async predictRecovery(id: number) {
    const item = await this.findOne(id);
    const [row] = await this.lostRepo.query(
      `SELECT * FROM predict_recovery_likelihood($1, $2, $3, $4)`,
      [item.category, item.location, Boolean(item.imageUrl), Boolean(item.isUrgent)],
    );
    return row;
  }

  async create(dto: CreateLostDto, user: User, file: Express.Multer.File) {
    const item = this.lostRepo.create({
      ...dto,
      category: dto.category || 'Other',
      isUrgent: dto.isUrgent === true || dto.isUrgent === 'true',
      lat: dto.lat !== undefined && dto.lat !== '' ? Number(dto.lat) : null,
      lng: dto.lng !== undefined && dto.lng !== '' ? Number(dto.lng) : null,
      createdBy: user,
      imageUrl: file ? file.filename : undefined,
    });
    const saved = await this.lostRepo.save(item);

    // Notify owners of matching active found items
    const matches = await this.findMatches(saved.id);
    for (const match of matches) {
      if (match.createdBy?.id && match.createdBy.id !== user.id) {
        await this.notificationsService.createForUser({
          userId: match.createdBy.id,
          type: 'match',
          message: `A newly reported lost item ("${saved.title}") may match your found post "${match.title}".`,
          itemType: 'lost',
          itemId: saved.id,
        });
      }
    }

    return saved;
  }

  async findByUserId(userId: number) {
    return this.lostRepo.find({
      where: { createdBy: { id: userId } },
      relations: ['createdBy'],
      order: { createdAt: 'DESC' }
    });
  }

  async checkDuplicate(title: string) {
    const clean = title.trim();
    if (clean.length < 3) return [];
    return this.lostRepo
      .createQueryBuilder('lost')
      .select(['lost.id', 'lost.title', 'lost.location', 'lost.createdAt'])
      .where('lost.status = :status', { status: 'lost' })
      .andWhere('similarity(lost.title, :clean) > 0.45', { clean })
      .orderBy('similarity(lost.title, :clean)', 'DESC')
      .limit(3)
      .getMany();
  }

  async findAll(query: ItemFilterQuery = {}) {
    return queryPaginatedItems(this.lostRepo, 'lost', query);
  }

  async findOne(id: number) {
    const item = await this.lostRepo.findOne({
      where: { id },
      relations: ['createdBy'], 
    });
    if (!item) throw new NotFoundException(`Item with ID ${id} not found`);
    return item;
  }
}