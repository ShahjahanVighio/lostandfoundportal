import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WatchlistService } from './watchlist.service';

@UseGuards(JwtAuthGuard)
@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlistService: WatchlistService) {}

  @Post()
  create(
    @Body() body: { keyword?: string; category?: string; location?: string },
    @Req() req,
  ) {
    return this.watchlistService.create(req.user.id, body);
  }

  @Get('my')
  findMine(@Req() req) {
    return this.watchlistService.findMine(req.user.id);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req) {
    return this.watchlistService.remove(id, req.user.id);
  }
}
