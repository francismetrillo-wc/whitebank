import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingModule } from '../booking/booking.module';
import { CaseHistoryModule } from '../case-history/case-history.module';
import { ChannelController } from '../channel/channel.controller';
import { DecisioningModule } from '../decisioning/decisioning.module';
import { OffersModule } from '../offers/offers.module';
import { StatementsModule } from '../statements/statements.module';
import { ReviewModule } from '../review/review.module';
import { ApplicantEntity } from './applicant.entity';
import { ApplicationEntity } from './application.entity';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';
import { CatalogueController } from './catalogue.controller';
import { CatalogueService } from './catalogue.service';
import { ProductEntity } from './product.entity';

/**
 * Application capture: the product, the applicants, and an application from
 * draft to submitted. The decision, review and booking modules pick an
 * application up from here.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProductEntity,
      ApplicantEntity,
      ApplicationEntity,
    ]),
    CaseHistoryModule,
    DecisioningModule,
    ReviewModule,
    BookingModule,
    OffersModule,
    StatementsModule,
  ],
  // The channel routes are served by the same service as the staff routes,
  // so that one set of rules decides both (ADR-005 R9).
  controllers: [CatalogueController, ApplicationsController, ChannelController],
  providers: [CatalogueService, ApplicationsService],
  exports: [TypeOrmModule],
})
export class ApplicationsModule {}
