import { Module } from '@nestjs/common';
import { FoundController } from './found.controller';
import { FoundService } from './found.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FoundItem } from './found.entity';
import { LostItem } from '../lost/lost.entity';
import { ItemImage } from '../items/item-image.entity';
import { WatchlistAlert } from '../watchlist/watchlist-alert.entity';

@Module({
  imports: [TypeOrmModule.forFeature([FoundItem, LostItem, ItemImage, WatchlistAlert])],
  controllers: [FoundController],
  providers: [FoundService]
})
export class FoundModule {}
