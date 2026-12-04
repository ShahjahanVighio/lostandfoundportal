import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatMessage } from './chat-message.entity';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { Claim } from '../claims/claim.entity';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ChatMessage, Claim, LostItem, FoundItem])],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
