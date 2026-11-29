import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CaseHistoryModule } from '../case-history/case-history.module';
import { StatementRequestEntity } from './statement-request.entity';
import { StatementService } from './statement.service';

/**
 * Edition 2.0: a loan officer's request for a referred applicant's bank
 * statements, their receipt from the borrower's app, and the customer
 * profile service's analysis of them. The rules are the pure functions in
 * `statement-rules.ts`; the service is reached through its port only
 * (ADR-003 R8).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([StatementRequestEntity]),
    CaseHistoryModule,
  ],
  providers: [StatementService],
  exports: [StatementService],
})
export class StatementsModule {}
