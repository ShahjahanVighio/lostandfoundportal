import { Module } from '@nestjs/common';
import { ClaimsController } from './claims.controller';
import { ClaimsService } from './claims.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Claim } from './claim.entity';
import { LostItem } from '../lost/lost.entity';
import { FoundItem } from '../found/found.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Claim, LostItem, FoundItem])],
  controllers: [ClaimsController],
  providers: [ClaimsService],
})
export class ClaimsModule {}
