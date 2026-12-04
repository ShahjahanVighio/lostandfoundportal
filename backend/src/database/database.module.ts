import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLog } from './audit-log.entity';
import { DbBootstrapService } from './db-bootstrap.service';

@Module({
  imports: [TypeOrmModule.forFeature([AuditLog])],
  providers: [DbBootstrapService],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
