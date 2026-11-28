import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CaseHistoryModule } from '../case-history/case-history.module';
import { OffersModule } from '../offers/offers.module';
import { BookingController } from './booking.controller';
import { BookingEntity } from './booking.entity';
import { BookingService } from './booking.service';
import { DisbursementEntity } from './disbursement.entity';
import { LoanAccountEntity } from './loan-account.entity';
import { RepaymentInstalmentEntity } from './repayment-instalment.entity';

/**
 * Booking an approved application: a booking prepared by one person and
 * checked by another, a loan account and its schedule from core banking,
 * and one disbursement. The rules are the pure functions in
 * `booking-rules.ts`. The two services are reached through their ports
 * only (ADR-003 R8); nothing here knows which adapter answers.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      BookingEntity,
      LoanAccountEntity,
      RepaymentInstalmentEntity,
      DisbursementEntity,
    ]),
    CaseHistoryModule,
    // Edition 2.0: a booking needs a passed pre-booking checklist.
    OffersModule,
  ],
  controllers: [BookingController],
  providers: [BookingService],
  exports: [BookingService],
})
export class BookingModule {}
