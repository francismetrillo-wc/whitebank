import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CaseHistoryModule } from '../case-history/case-history.module';
import { RecommendationEntity } from './recommendation.entity';
import { ReviewController } from './review.controller';
import { ReviewService } from './review.service';

/**
 * The review of a referral: recommendation, approval within an authority
 * limit, escalation, and maker-checker. The rules are the pure functions in
 * `review-rules.ts`; the service applies them inside the transaction of
 * each act.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([RecommendationEntity]),
    CaseHistoryModule,
  ],
  controllers: [ReviewController],
  providers: [ReviewService],
  exports: [ReviewService],
})
export class ReviewModule {}
