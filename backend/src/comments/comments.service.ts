import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Comment } from './comment.entity';
import { FoundItem } from 'src/found/found.entity';
import { LostItem } from 'src/lost/lost.entity';
import { MarketplaceItem } from 'src/marketplace/marketplace.entity';
import { User, UserRole } from 'src/users/user.entity';
import { Repository } from 'typeorm';
import { Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

@Injectable()
export class CommentsService {
  private readonly itemUpdates$ = new Subject<{ itemType: string; itemId: number }>();

  constructor(
    @InjectRepository(Comment)
    private readonly commentRepository: Repository<Comment>,
    @InjectRepository(LostItem)
    private readonly lostRepository: Repository<LostItem>,
    @InjectRepository(FoundItem)
    private readonly foundRepository: Repository<FoundItem>,
    @InjectRepository(MarketplaceItem)
    private readonly marketplaceRepository: Repository<MarketplaceItem>,
    private readonly notificationsService: NotificationsService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  getStreamForItem(itemType: 'lost' | 'found' | 'marketplace', itemId: number) {
    return this.itemUpdates$.asObservable().pipe(
      filter((e) => e.itemType === itemType && e.itemId === itemId),
      map(() => ({ data: { updated: true } })),
    );
  }

  async create(
    createCommentDto: { text: string; itemId: number; itemType: 'lost' | 'found' | 'marketplace'; parentId?: number },
    user: User,
  ) {
    const { text, itemId, itemType, parentId } = createCommentDto;

    const item =
      itemType === 'lost'
        ? await this.lostRepository.findOne({ where: { id: itemId }, relations: ['createdBy'] })
        : itemType === 'found'
          ? await this.foundRepository.findOne({ where: { id: itemId }, relations: ['createdBy'] })
          : await this.marketplaceRepository.findOne({ where: { id: itemId }, relations: ['createdBy'] });

    if (!item) {
      throw new NotFoundException(
        `${itemType === 'lost' ? 'Lost' : itemType === 'found' ? 'Found' : 'Marketplace'} item not found`,
      );
    }

    let parent: Comment | null = null;
    if (parentId !== undefined && parentId !== null) {
      parent = await this.commentRepository.findOne({
        where: { id: Number(parentId) },
        relations: ['user'],
      });
      if (!parent) {
        throw new NotFoundException('Parent comment not found');
      }
      if (parent.itemType !== itemType || parent.itemId !== itemId) {
        throw new BadRequestException('Parent comment does not belong to this item');
      }
    }

    const comment = this.commentRepository.create({
      text,
      itemId,
      itemType,
      user,
      parent,
    });

    const saved = await this.commentRepository.save(comment);
    this.itemUpdates$.next({ itemType, itemId });
    this.realtimeGateway.emitCommentUpdate(itemType, itemId);

    if (parent?.user?.id && parent.user.id !== user.id) {
      await this.notificationsService.createForUser({
        userId: parent.user.id,
        type: 'comment',
        message: `New reply to your comment on "${item.title}": "${text.slice(0, 60)}"`,
        itemType,
        itemId,
      });
    }

    if (
      item.createdBy?.id &&
      item.createdBy.id !== user.id &&
      item.createdBy.id !== parent?.user?.id
    ) {
      await this.notificationsService.createForUser({
        userId: item.createdBy.id,
        type: 'comment',
        message: `New comment on your ${itemType} item "${item.title}": "${text.slice(0, 60)}"`,
        itemType,
        itemId,
      });
    }

    return saved;
  }

  async findByItem(itemType: 'lost' | 'found' | 'marketplace', itemId: number) {
    // Recursive CTE to load hierarchical comment threads with depth
    const rows: Array<{
      id: number;
      text: string;
      itemId: number;
      itemType: 'lost' | 'found' | 'marketplace';
      parentId: number | null;
      createdAt: Date;
      depth: number;
      userId: number;
      userName: string;
      userAvatarUrl: string | null;
      userRole: string;
    }> = await this.commentRepository.query(
      `
      WITH RECURSIVE comment_tree AS (
        SELECT
          c.id, c.text, c."itemId", c."itemType", c."parentId", c."createdAt", c."userId",
          0 AS depth
        FROM comments c
        WHERE c."itemType" = $1 AND c."itemId" = $2 AND c."parentId" IS NULL

        UNION ALL

        SELECT
          child.id, child.text, child."itemId", child."itemType", child."parentId", child."createdAt", child."userId",
          ct.depth + 1 AS depth
        FROM comments child
        INNER JOIN comment_tree ct ON child."parentId" = ct.id
      )
      SELECT
        ct.id, ct.text, ct."itemId", ct."itemType", ct."parentId", ct."createdAt", ct.depth,
        u.id AS "userId", u.name AS "userName", u."avatarUrl" AS "userAvatarUrl", u.role AS "userRole"
      FROM comment_tree ct
      LEFT JOIN users u ON u.id = ct."userId"
      ORDER BY ct.depth ASC, ct."createdAt" ASC
      `,
      [itemType, itemId],
    );

    const nodeMap = new Map<number, any>();
    for (const r of rows) {
      nodeMap.set(r.id, {
        id: r.id,
        text: r.text,
        itemId: r.itemId,
        itemType: r.itemType,
        createdAt: r.createdAt,
        depth: r.depth,
        user: {
          id: r.userId,
          name: r.userName,
          avatarUrl: r.userAvatarUrl,
          role: r.userRole,
        },
        replies: [],
      });
    }

    const roots: any[] = [];
    for (const r of rows) {
      const node = nodeMap.get(r.id);
      if (r.parentId && nodeMap.has(r.parentId)) {
        nodeMap.get(r.parentId).replies.push(node);
      } else {
        roots.push(node);
      }
    }

    // Newest top-level comments first; replies inside each thread stay chronological
    return roots.reverse();
  }

  async remove(id: number, user: { id: number; role: string }) {
    const comment = await this.commentRepository.findOne({
      where: { id },
      relations: ['user'],
    });
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.user?.id !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only delete your own comments');
    }
    await this.commentRepository.delete(id);
    return { message: 'Comment deleted' };
  }
}