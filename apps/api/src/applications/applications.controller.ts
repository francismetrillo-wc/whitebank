import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/access.decorators';
import type { AuthenticatedUser } from '../auth/staff';
import { assertEmptyBody } from '../common/empty-body';
import { IdParam } from '../common/id-param';
import { DeclineDto, RecommendDto, ReturnDto } from '../review/review.dto';
import { CreateApplicationDto, UpdateApplicationDto } from './application.dto';
import type { DecisionView } from '../decisioning/decision.views';
import type {
  ApplicationSummaryView,
  ApplicationView,
} from './application.types';
import { ApplicationsService } from './applications.service';

/**
 * Everything that is done to one application: capture, the decision, and
 * the review of a referral. Each route states who may call it. The role is
 * only the first check: what a given user may do to a given application is
 * decided in the service, from the stored record (ADR-002 R2).
 */
@ApiTags('applications')
@ApiBearerAuth()
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  /** Creates a draft. It may be partial. */
  @Roles('LOAN_OFFICER')
  @Post()
  create(
    @Body() body: CreateApplicationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.applications.create(body, user);
  }

  /** Newest first. */
  @Roles('LOAN_OFFICER')
  @Get()
  list(): Promise<ApplicationSummaryView[]> {
    return this.applications.list();
  }

  /**
   * One application, with its case history. A loan officer may open any;
   * an approver only one that has been recommended, and is answered "not
   * found" for any other.
   */
  @Roles('LOAN_OFFICER', 'APPROVER')
  @Get(':id')
  get(
    @IdParam() id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.applications.get(id, user);
  }

  /** Changes a draft. A field not sent is left alone; null clears it. */
  @Roles('LOAN_OFFICER')
  @Patch(':id')
  update(
    @IdParam() id: string,
    @Body() body: UpdateApplicationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.applications.update(id, body, user);
  }

  /** Submits a complete draft. It is decided at once. */
  @Roles('LOAN_OFFICER')
  @Post(':id/submit')
  @HttpCode(200)
  submit(
    @IdParam() id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.applications.submit(id, user);
  }

  /**
   * Runs the decision for an application whose decision did not run, or
   * whose latest decision was a referral made without a service.
   */
  @Roles('LOAN_OFFICER')
  @Post(':id/decision')
  @HttpCode(200)
  runDecision(
    @IdParam() id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.applications.runDecision(id, user);
  }

  /** Every decision made for the application, oldest first. */
  @Roles('LOAN_OFFICER')
  @Get(':id/decisions')
  listDecisions(@IdParam() id: string): Promise<DecisionView[]> {
    return this.applications.listDecisions(id);
  }

  /**
   * Recommends approval at an amount and a tenor, or decline, on a referred
   * application. A recommendation that differs from the system's needs a
   * reason code and a rationale.
   */
  @Roles('LOAN_OFFICER')
  @Post(':id/recommendation')
  @HttpCode(200)
  recommend(
    @IdParam() id: string,
    @Body() body: RecommendDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.applications.recommend(id, body, user);
  }

  /** Approves at the recommended terms. The request carries nothing. */
  @Roles('APPROVER')
  @Post(':id/approve')
  @HttpCode(200)
  approve(
    @IdParam() id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    assertEmptyBody(body);
    return this.applications.approve(id, user);
  }

  /** Declines, with a review reason and a note. */
  @Roles('APPROVER')
  @Post(':id/decline')
  @HttpCode(200)
  decline(
    @IdParam() id: string,
    @Body() body: DeclineDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.applications.decline(id, body, user);
  }

  /** Sends the case back to the loan officer, with a note. */
  @Roles('APPROVER')
  @Post(':id/return')
  @HttpCode(200)
  returnToOfficer(
    @IdParam() id: string,
    @Body() body: ReturnDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.applications.returnToOfficer(id, body, user);
  }

  /** Passes a case above the caller's authority up. The request carries nothing. */
  @Roles('APPROVER')
  @Post(':id/escalate')
  @HttpCode(200)
  escalate(
    @IdParam() id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    assertEmptyBody(body);
    return this.applications.escalate(id, user);
  }
}
