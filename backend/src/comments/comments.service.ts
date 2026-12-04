import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Comment } from './comment.entity';
import { FoundItem } from 'src/found/found.entity';
import { LostItem } from 'src/lost/lost.entity';
import { User, UserRole } from 'src/users/user.entity';
import { Repository } from 'typeorm';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentRepository: Repository<Comment>,
    @InjectRepository(LostItem)
    private readonly lostRepository: Repository<LostItem>,
    @InjectRepository(FoundItem)
    private readonly foundRepository: Repository<FoundItem>,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(
    createCommentDto: { text: string; itemId: number; itemType: 'lost' | 'found'; parentId?: number },
    user: User,
  ) {
    const { text, itemId, itemType, parentId } = createCommentDto;

    const item =
      itemType === 'lost'
        ? await this.lostRepository.findOne({ where: { id: itemId }, relations: ['createdBy'] })
        : await this.foundRepository.findOne({ where: { id: itemId }, relations: ['createdBy'] });

    if (!item) {
      throw new NotFoundException(`${itemType === 'lost' ? 'Lost' : 'Found'} item not found`);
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

  async findByItem(itemType: 'lost' | 'found', itemId: number) {
    const all = await this.commentRepository.find({
      where: {
        itemType: itemType as any,
        itemId,
      },
      relations: ['user', 'parent'],
      order: { createdAt: 'ASC' },
    });

    const nodeMap = new Map<number, Comment & { replies: any[] }>();
    for (const c of all) {
      nodeMap.set(c.id, { ...c, replies: [] });
    }

    const roots: (Comment & { replies: any[] })[] = [];
    for (const c of all) {
      const node = nodeMap.get(c.id)!;
      if (c.parent?.id && nodeMap.has(c.parent.id)) {
        nodeMap.get(c.parent.id)!.replies.push(node);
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