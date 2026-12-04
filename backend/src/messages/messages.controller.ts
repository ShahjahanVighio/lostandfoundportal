import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Sse,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MessagesService } from './messages.service';
import { chatAttachmentUploadOptions } from '../common/utils/upload.config';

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
      itemType?: 'lost' | 'found' | 'marketplace';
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
  @UseInterceptors(FileInterceptor('file', chatAttachmentUploadOptions))
  sendMessage(
    @Param('conversationId', ParseIntPipe) conversationId: number,
    @Body() body: { text?: string; replyToId?: number | string },
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() req,
  ) {
    return this.messagesService.sendMessage(conversationId, req.user.id, body, file);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('message/:messageId/react')
  react(
    @Param('messageId', ParseIntPipe) messageId: number,
    @Body('emoji') emoji: string,
    @Req() req,
  ) {
    return this.messagesService.reactToMessage(messageId, req.user.id, emoji);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('message/:messageId')
  unsend(@Param('messageId', ParseIntPipe) messageId: number, @Req() req) {
    return this.messagesService.unsendMessage(messageId, req.user.id);
  }
}
