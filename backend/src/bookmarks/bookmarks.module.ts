import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bookmark } from './bookmark.entity';
import { BookmarksService } from './bookmarks.service';
import { BookmarksController } from './bookmarks.controller';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Bookmark, LostItem, FoundItem])],
  controllers: [BookmarksController],
  providers: [BookmarksService],
})
export class BookmarksModule {}
