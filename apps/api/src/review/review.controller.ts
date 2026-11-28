import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/access.decorators';
import type { AuthenticatedUser } from '../auth/staff';
import type { ReviewReason } from './review-reasons';
import { ReviewService } from './review.service';
import type { ApprovalItemView } from './review.types';

/**
 * What a reviewer reads before acting. The acts themselves (recommend,
 * approve, decline, return, escalate) are routes of the application they
 * act on, in the applications controller.
 */
@ApiTags('review')
@ApiBearerAuth()
@Controller()
export class ReviewController {
  constructor(private readonly review: ReviewService) {}

  /** The applications awaiting an approver, longest waiting first. */
  @Roles('APPROVER')
  @Get('approvals')
  approvals(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApprovalItemView[]> {
    return this.review.approvals(user);
  }

  /** The reasons a person may give for an override or a decline. */
  @Roles('LOAN_OFFICER', 'APPROVER')
  @Get('review/reason-codes')
  reasons(): ReviewReason[] {
    return this.review.reasons();
  }
}
