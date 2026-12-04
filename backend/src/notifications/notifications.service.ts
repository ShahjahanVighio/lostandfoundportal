import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification, NotificationType } from './notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private notificationRepo: Repository<Notification>,
  ) {}

  async createForUser(params: {
    userId: number;
    type: NotificationType;
    message: string;
    itemType: 'lost' | 'found';
    itemId: number;
  }) {
    const notification = this.notificationRepo.create({
      user: { id: params.userId } as any,
      type: params.type,
      message: params.message,
      itemType: params.itemType,
      itemId: params.itemId,
    });
    return this.notificationRepo.save(notification);
  }

  async findForUser(userId: number) {
    const items = await this.notificationRepo.find({
      where: { user: { id: userId } },
      order: { createdAt: 'DESC' },
      take: 30,
    });
    const unreadCount = items.filter((n) => !n.isRead).length;
    return { items, unreadCount };
  }

  async markRead(id: number, userId: number) {
    await this.notificationRepo.update(
      { id, user: { id: userId } },
      { isRead: true },
    );
    return { success: true };
  }

  async markAllRead(userId: number) {
    await this.notificationRepo.update(
      { user: { id: userId }, isRead: false },
      { isRead: true },
    );
    return { success: true };
  }
}
