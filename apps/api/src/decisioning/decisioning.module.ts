import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CaseHistoryModule } from '../case-history/case-history.module';
import { DecisionRecordEntity } from './decision-record.entity';
import { DecisionService } from './decision.service';
import { DecisionsController } from './decisions.controller';
import { PolicyRegistry } from './policy/policy-registry';

/**
 * The automated decision: the policy (pure functions, in `policy/`), the
 * service that gathers its inputs and stores its result, and the record.
 *
 * It asks for the credit bureau and the screening service by their port
 * tokens and imports no adapter. Which adapter answers is decided in the
 * simulators module, the only place that binds one (ADR-003 R8).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([DecisionRecordEntity]),
    CaseHistoryModule,
  ],
  controllers: [DecisionsController],
  providers: [DecisionService, PolicyRegistry],
  exports: [DecisionService],
})
export class DecisioningModule {}
