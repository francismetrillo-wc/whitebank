import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CaseHistoryEntryEntity } from './case-history-entry.entity';
import { CaseHistoryService } from './case-history.service';

/**
 * The permanent record of what happened to each application. Every module
 * that changes an application writes to it through CaseHistoryService,
 * inside the same transaction as the change.
 */
@Module({
  imports: [TypeOrmModule.forFeature([CaseHistoryEntryEntity])],
  providers: [CaseHistoryService],
  exports: [CaseHistoryService],
})
export class CaseHistoryModule {}
