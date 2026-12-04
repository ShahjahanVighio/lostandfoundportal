import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { Notification, NotificationType } from './notification.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';

@Injectable()
export class NotificationsService {
  private readonly stream$ = new Subject<{ userId: number; notification: Notification }>();

  constructor(
    @InjectRepository(Notification)
    private notificationRepo: Repository<Notification>,
    private realtimeGateway: RealtimeGateway,
  ) {}

  getStreamForUser(userId: number) {
    return this.stream$.asObservable().pipe(
      filter((event) => event.userId === userId),
      map((event) => ({ data: event.notification })),
    );
  }

  async createForUser(params: {
    userId: number;
    type: NotificationType;
    message: string;
    itemType: 'lost' | 'found' | 'marketplace';
    itemId: number;
  }) {
    const notification = this.notificationRepo.create({
      user: { id: params.userId } as any,
      type: params.type,
      message: params.message,
      itemType: params.itemType,
      itemId: params.itemId,
    });
    const saved = await this.notificationRepo.save(notification);
    this.stream$.next({ userId: params.userId, notification: saved });
    this.realtimeGateway.emitNotification(params.userId, saved);
    return saved;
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
