import { Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/access.decorators';
import { IdParam } from '../common/id-param';
import { DecisionService } from './decision.service';
import type { ReplayView } from './decision.views';

/** Decision records. In this release, for loan officers only. */
@ApiTags('decisions')
@ApiBearerAuth()
@Controller('decisions')
export class DecisionsController {
  constructor(private readonly decisions: DecisionService) {}

  /**
   * Re-runs a record's own policy version on its own stored inputs and
   * reports whether the result is the same. Changes nothing.
   */
  @Roles('LOAN_OFFICER')
  @Post(':id/replay')
  @HttpCode(200)
  replay(@IdParam() id: string): Promise<ReplayView> {
    return this.decisions.replay(id);
  }
}
