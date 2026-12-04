import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Flag } from './flag.entity';
import { FlagsService } from './flags.service';
import { FlagsController } from './flags.controller';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Flag, LostItem, FoundItem])],
  controllers: [FlagsController],
  providers: [FlagsService],
})
export class FlagsModule {}
