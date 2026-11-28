import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CaseHistoryModule } from '../case-history/case-history.module';
import { OfferEntity } from './offer.entity';
import { OfferService } from './offer.service';

/**
 * Edition 2.0: the offer made to the borrower for an approved application,
 * its acceptance and signature, the documents of a case, and the
 * pre-booking checklist. The rules are the pure functions in
 * `offer-rules.ts`. The core's quote, the customer profile service and the
 * e-signature service are reached through their ports only (ADR-003 R8).
 */
@Module({
  imports: [TypeOrmModule.forFeature([OfferEntity]), CaseHistoryModule],
  providers: [OfferService],
  exports: [OfferService],
})
export class OffersModule {}
