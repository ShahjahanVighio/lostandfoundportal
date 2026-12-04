import { BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, Sse, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CommentsService } from './comments.service';

@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Sse('stream/:type/:id')
  stream(
    @Param('type') type: 'lost' | 'found' | 'marketplace',
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.commentsService.getStreamForItem(type, id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async create(
    @Body() body: { text: string; itemId: number; itemType: 'lost' | 'found' | 'marketplace'; parentId?: number },
    @Req() req,
  ) {
    if (!body.text?.trim()) {
      throw new BadRequestException('Comment text is required');
    }
    if (!['lost', 'found', 'marketplace'].includes(body.itemType)) {
      throw new BadRequestException('Invalid itemType');
    }
    return this.commentsService.create(
      {
        text: body.text.trim(),
        itemId: Number(body.itemId),
        itemType: body.itemType,
        parentId: body.parentId !== undefined ? Number(body.parentId) : undefined,
      },
      req.user,
    );
  }

  @Get(':type/:id')
  async findAll(
    @Param('type') type: 'lost' | 'found' | 'marketplace',
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.commentsService.findByItem(type, id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req) {
    return this.commentsService.remove(id, req.user);
  }
}