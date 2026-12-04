import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { Conversation } from './conversation.entity';
import { DirectMessage } from './direct-message.entity';
import { User } from '../users/user.entity';

@Injectable()
export class MessagesService {
  private readonly stream$ = new Subject<{
    recipientUserId: number;
    conversationId: number;
    message: DirectMessage;
  }>();

  constructor(
    @InjectRepository(Conversation)
    private convRepo: Repository<Conversation>,
    @InjectRepository(DirectMessage)
    private msgRepo: Repository<DirectMessage>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
  ) {}

  getStreamForUser(userId: number) {
    return this.stream$.asObservable().pipe(
      filter((e) => e.recipientUserId === userId),
      map((e) => ({
        data: { conversationId: e.conversationId, message: e.message },
      })),
    );
  }

  async startConversation(
    currentUserId: number,
    body: {
      recipientId: number;
      itemType?: 'lost' | 'found';
      itemId?: number;
      itemTitle?: string;
    },
  ) {
    const recipientId = Number(body.recipientId);
    if (!recipientId || recipientId === currentUserId) {
      throw new BadRequestException('Cannot start a conversation with yourself');
    }

    const recipient = await this.userRepo.findOne({ where: { id: recipientId } });
    if (!recipient) throw new NotFoundException('Recipient user not found');

    const [u1, u2] =
      currentUserId < recipientId
        ? [currentUserId, recipientId]
        : [recipientId, currentUserId];

    let conv = await this.convRepo.findOne({
      where: { user1: { id: u1 }, user2: { id: u2 } },
    });

    if (!conv) {
      conv = this.convRepo.create({
        user1: { id: u1 } as any,
        user2: { id: u2 } as any,
        itemType: body.itemType ?? null,
        itemId: body.itemId ? Number(body.itemId) : null,
        itemTitle: body.itemTitle ?? null,
        lastMessageAt: new Date(),
      });
      conv = await this.convRepo.save(conv);
      conv = (await this.convRepo.findOne({ where: { id: conv.id } }))!;
    } else if (body.itemTitle) {
      conv.itemType = body.itemType ?? conv.itemType;
      conv.itemId = body.itemId ? Number(body.itemId) : conv.itemId;
      conv.itemTitle = body.itemTitle;
      await this.convRepo.save(conv);
    }

    return conv;
  }

  async listConversations(userId: number) {
    const conversations = await this.convRepo.find({
      where: [{ user1: { id: userId } }, { user2: { id: userId } }],
      order: { lastMessageAt: 'DESC' },
    });

    return Promise.all(
      conversations.map(async (conv) => {
        const otherUser = conv.user1.id === userId ? conv.user2 : conv.user1;
        const lastMsg = await this.msgRepo.findOne({
          where: { conversation: { id: conv.id } },
          order: { createdAt: 'DESC' },
        });
        const unreadCount = await this.msgRepo.count({
          where: {
            conversation: { id: conv.id },
            sender: { id: Not(userId) },
            isRead: false,
          },
        });
        return {
          ...conv,
          otherUser,
          lastMessage: lastMsg?.text || '',
          unreadCount,
        };
      }),
    );
  }

  async getUnreadTotal(userId: number) {
    const [row] = await this.msgRepo.query(
      `
      SELECT COUNT(dm.id)::int AS count
      FROM direct_messages dm
      INNER JOIN conversations c ON c.id = dm."conversationId"
      WHERE (c."user1Id" = $1 OR c."user2Id" = $1)
        AND dm."senderId" <> $1
        AND dm."isRead" = false
      `,
      [userId],
    );
    return { unreadCount: Number(row?.count || 0) };
  }

  private async verifyParticipant(conversationId: number, userId: number) {
    const conv = await this.convRepo.findOne({ where: { id: conversationId } });
    if (!conv) throw new NotFoundException('Conversation not found');
    if (conv.user1.id !== userId && conv.user2.id !== userId) {
      throw new ForbiddenException('You are not part of this conversation');
    }
    return conv;
  }

  async getMessages(conversationId: number, userId: number) {
    await this.verifyParticipant(conversationId, userId);

    // Mark incoming messages as read
    await this.msgRepo
      .createQueryBuilder()
      .update(DirectMessage)
      .set({ isRead: true })
      .where('"conversationId" = :cid AND "senderId" <> :uid AND "isRead" = false', {
        cid: conversationId,
        uid: userId,
      })
      .execute();

    return this.msgRepo.find({
      where: { conversation: { id: conversationId } },
      order: { createdAt: 'ASC' },
    });
  }

  async sendMessage(conversationId: number, userId: number, text: string) {
    if (!text?.trim()) throw new BadRequestException('Message text is required');
    const conv = await this.verifyParticipant(conversationId, userId);

    const msg = this.msgRepo.create({
      conversation: conv,
      sender: { id: userId } as any,
      text: text.trim(),
    });
    const saved = await this.msgRepo.save(msg);
    const full = (await this.msgRepo.findOne({ where: { id: saved.id } }))!;

    await this.convRepo.update(conv.id, { lastMessageAt: new Date() });

    const otherUserId = conv.user1.id === userId ? conv.user2.id : conv.user1.id;
    this.stream$.next({
      recipientUserId: otherUserId,
      conversationId: conv.id,
      message: full,
    });

    return full;
  }
}
