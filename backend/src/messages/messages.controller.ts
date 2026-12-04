import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  Sse,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MessagesService } from './messages.service';

@Controller('messages')
export class MessagesController {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly jwtService: JwtService,
  ) {}

  @Sse('stream')
  stream(@Query('token') token: string) {
    if (!token) throw new UnauthorizedException('Missing token');
    try {
      const payload = this.jwtService.verify(token);
      return this.messagesService.getStreamForUser(Number(payload.sub));
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('start')
  start(
    @Body()
    body: {
      recipientId: number;
      itemType?: 'lost' | 'found';
      itemId?: number;
      itemTitle?: string;
    },
    @Req() req,
  ) {
    return this.messagesService.startConversation(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('conversations')
  listConversations(@Req() req) {
    return this.messagesService.listConversations(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('unread-count')
  getUnreadCount(@Req() req) {
    return this.messagesService.getUnreadTotal(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':conversationId')
  getMessages(
    @Param('conversationId', ParseIntPipe) conversationId: number,
    @Req() req,
  ) {
    return this.messagesService.getMessages(conversationId, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':conversationId')
  sendMessage(
    @Param('conversationId', ParseIntPipe) conversationId: number,
    @Body('text') text: string,
    @Req() req,
  ) {
    return this.messagesService.sendMessage(conversationId, req.user.id, text);
  }
}
