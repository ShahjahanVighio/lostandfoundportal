import { Controller, Get, Param, ParseIntPipe, Patch, Query, Req, Sse, UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly jwtService: JwtService,
  ) {}

  @Sse('stream')
  stream(@Query('token') token: string) {
    if (!token) throw new UnauthorizedException('Missing token');
    try {
      const payload = this.jwtService.verify(token);
      return this.notificationsService.getStreamForUser(Number(payload.sub));
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  findMine(@Req() req) {
    return this.notificationsService.findForUser(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('read-all')
  markAllRead(@Req() req) {
    return this.notificationsService.markAllRead(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/read')
  markRead(@Param('id', ParseIntPipe) id: number, @Req() req) {
    return this.notificationsService.markRead(id, req.user.id);
  }
}
