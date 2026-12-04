import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WatchlistAlert } from './watchlist-alert.entity';
import { WatchlistService } from './watchlist.service';
import { WatchlistController } from './watchlist.controller';

@Module({
  imports: [TypeOrmModule.forFeature([WatchlistAlert])],
  controllers: [WatchlistController],
  providers: [WatchlistService],
})
export class WatchlistModule {}
