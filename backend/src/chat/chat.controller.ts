import { Body, Controller, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ChatService } from './chat.service';

@UseGuards(JwtAuthGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get(':claimId')
  getMessages(@Param('claimId', ParseIntPipe) claimId: number, @Req() req) {
    return this.chatService.getMessages(claimId, req.user);
  }

  @Post(':claimId')
  sendMessage(
    @Param('claimId', ParseIntPipe) claimId: number,
    @Body('text') text: string,
    @Req() req,
  ) {
    return this.chatService.sendMessage(claimId, text, req.user);
  }
}
