import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApplicationsService } from '../applications/applications.service';
import { CurrentUser, Roles } from '../auth/access.decorators';
import { type AuthenticatedUser, CHANNEL_ROLE } from '../auth/staff';
import { assertEmptyBody } from '../common/empty-body';
import { IdParam } from '../common/id-param';
import { RequestValidationException } from '../common/problem-details';
import { EditionTwoOnly } from '../config/edition.guard';
import type { BorrowerApplicationView } from './borrower-view';
import {
  ChannelApplicationDto,
  ChannelStatementsDto,
  PRINTABLE_ASCII_1_TO_100,
} from './channel.dto';

/**
 * What the borrower's app may do, through its own backend: send a complete
 * application for a customer, and read where that customer's applications
 * stand. Edition 2.0 only (ADR-005 R3).
 *
 * The caller is the channel identity, by its service credential, and
 * nobody else: no staff role may call these routes, and the channel
 * identity may call no other (ADR-005 R5). Every lending rule is applied
 * here, in lending, by the rules that apply to a staff member's
 * application; the app's backend holds none (ADR-005 R9).
 */
@ApiTags('channel')
@ApiBearerAuth()
@EditionTwoOnly()
@Roles(CHANNEL_ROLE)
@Controller('channel')
export class ChannelController {
  constructor(private readonly applications: ApplicationsService) {}

  /**
   * Receives an application from the app: created, submitted and decided
   * in one request. Answered with 201, or with 200 and the application
   * first made when the safe-retry key was used before.
   */
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description:
      'The safe-retry key: 1 to 100 printable ASCII characters. A repeat creates nothing.',
  })
  @Post('applications')
  async receive(
    @Body() body: ChannelApplicationDto,
    @Headers('idempotency-key') key: string | undefined,
    @CurrentUser() channel: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BorrowerApplicationView> {
    if (key === undefined || !PRINTABLE_ASCII_1_TO_100.test(key)) {
      throw new RequestValidationException([
        {
          field: 'Idempotency-Key',
          messages: [
            'The Idempotency-Key header must be 1 to 100 printable ASCII characters',
          ],
        },
      ]);
    }
    const { created, application } = await this.applications.receiveFromApp(
      body,
      key,
      channel,
    );
    response.status(created ? 201 : 200);
    return application;
  }

  /** A customer's applications from every channel, newest first, drafts left out. */
  @Get('customers/:customerReference/applications')
  listForCustomer(
    @Param('customerReference') customerReference: string,
  ): Promise<BorrowerApplicationView[]> {
    return this.applications.listForCustomer(customerReference);
  }

  /**
   * The borrower accepted the offer and signed, as the app's backend
   * reports it. Lending asks the e-signature service whether the agreement
   * is signed before it records anything; an offer accepted before is
   * answered as it stands, so a repeat is safe. The request carries
   * nothing.
   */
  @Post('applications/:id/offer/acceptance')
  @HttpCode(200)
  acceptOffer(
    @IdParam() id: string,
    @Body() body: unknown,
    @CurrentUser() channel: AuthenticatedUser,
  ): Promise<BorrowerApplicationView> {
    assertEmptyBody(body);
    return this.applications.acceptOffer(id, channel);
  }

  /**
   * A customer's bank statements are given, as the app's backend reports
   * it, for an application that waits for them. Lending has them analysed
   * by the customer profile service, for its own applicant, and returns
   * the application to review. Statements received before are answered as
   * they stand, so a repeat is safe.
   */
  @Post('applications/:id/statements')
  @HttpCode(200)
  receiveStatements(
    @IdParam() id: string,
    @Body() body: ChannelStatementsDto,
    @CurrentUser() channel: AuthenticatedUser,
  ): Promise<BorrowerApplicationView> {
    return this.applications.receiveStatements(
      id,
      body.customerReference,
      channel,
    );
  }
}
