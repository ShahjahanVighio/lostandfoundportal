import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatMessage } from './chat-message.entity';
import { Claim, ClaimStatus } from '../claims/claim.entity';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';
import { UserRole } from '../users/user.entity';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatMessage)
    private chatRepo: Repository<ChatMessage>,
    @InjectRepository(Claim)
    private claimRepo: Repository<Claim>,
    @InjectRepository(LostItem)
    private lostRepo: Repository<LostItem>,
    @InjectRepository(FoundItem)
    private foundRepo: Repository<FoundItem>,
  ) {}

  private async verifyChatAccess(claimId: number, user: { id: number; role: string }) {
    const claim = await this.claimRepo.findOne({
      where: { id: claimId },
      relations: ['user'],
    });
    if (!claim) throw new NotFoundException('Claim not found');
    if (claim.status !== ClaimStatus.APPROVED) {
      throw new BadRequestException('Handover chat is only available for approved claims');
    }

    const item =
      claim.itemType === 'lost'
        ? await this.lostRepo.findOne({ where: { id: claim.itemId }, relations: ['createdBy'] })
        : await this.foundRepo.findOne({ where: { id: claim.itemId }, relations: ['createdBy'] });

    const isClaimant = claim.user?.id === user.id;
    const isReporter = item?.createdBy?.id === user.id;
    const isAdmin = user.role === UserRole.ADMIN;

    if (!isClaimant && !isReporter && !isAdmin) {
      throw new ForbiddenException('You do not have access to this handover chat');
    }

    return claim;
  }

  async getMessages(claimId: number, user: { id: number; role: string }) {
    await this.verifyChatAccess(claimId, user);
    return this.chatRepo.find({
      where: { claim: { id: claimId } },
      order: { createdAt: 'ASC' },
    });
  }

  async sendMessage(claimId: number, text: string, user: { id: number; role: string }) {
    if (!text?.trim()) throw new BadRequestException('Message text is required');
    const claim = await this.verifyChatAccess(claimId, user);
    const msg = this.chatRepo.create({
      claim,
      sender: { id: user.id } as any,
      text: text.trim(),
    });
    return this.chatRepo.save(msg);
  }
}
