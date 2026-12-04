import { BadRequestException, Body, Controller, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BookmarksService } from './bookmarks.service';

@UseGuards(JwtAuthGuard)
@Controller('bookmarks')
export class BookmarksController {
  constructor(private readonly bookmarksService: BookmarksService) {}

  @Post('toggle')
  toggle(
    @Body() body: { itemType: 'lost' | 'found'; itemId: number },
    @Req() req,
  ) {
    if (!['lost', 'found'].includes(body.itemType)) {
      throw new BadRequestException('Invalid itemType');
    }
    return this.bookmarksService.toggle(
      req.user.id,
      body.itemType,
      Number(body.itemId),
    );
  }

  @Get('my')
  findMy(@Req() req) {
    return this.bookmarksService.findMyBookmarks(req.user.id);
  }

  @Get('check/:type/:id')
  check(
    @Param('type') type: 'lost' | 'found',
    @Param('id', ParseIntPipe) id: number,
    @Req() req,
  ) {
    return this.bookmarksService.isBookmarked(req.user.id, type, id);
  }
}
