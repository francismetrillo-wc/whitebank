import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/access.decorators';
import type { AuthenticatedUser } from '../auth/staff';
import { IdParam } from '../common/id-param';
import { CreateApplicationDto, UpdateApplicationDto } from './application.dto';
import type {
  ApplicationSummaryView,
  ApplicationView,
} from './application.types';
import { ApplicationsService } from './applications.service';

/**
 * Application capture. Each route states who may call it; in this release
 * that is the loan officer for every one of them. The other roles get
 * access with the slices that give them something to do.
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

  /** One application, with its case history. */
  @Roles('LOAN_OFFICER')
  @Get(':id')
  get(@IdParam() id: string): Promise<ApplicationView> {
    return this.applications.get(id);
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

  /** Submits a complete draft. */
  @Roles('LOAN_OFFICER')
  @Post(':id/submit')
  @HttpCode(200)
  submit(
    @IdParam() id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.applications.submit(id, user);
  }
}
