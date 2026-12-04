import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MarketplaceItem } from './marketplace.entity';
import { MarketplaceRating } from './marketplace-rating.entity';
import { MarketplaceService } from './marketplace.service';
import { MarketplaceController } from './marketplace.controller';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';
import { User } from '../users/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MarketplaceItem,
      MarketplaceRating,
      LostItem,
      FoundItem,
      User,
    ]),
  ],
  controllers: [MarketplaceController],
  providers: [MarketplaceService],
  exports: [MarketplaceService],
})
export class MarketplaceModule {}
