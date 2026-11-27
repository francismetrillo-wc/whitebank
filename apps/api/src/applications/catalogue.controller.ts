import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/access.decorators';
import type { ApplicantView, ProductView } from './application.types';
import { CatalogueService } from './catalogue.service';

/** What a loan officer chooses from when capturing an application. */
@ApiTags('catalogue')
@ApiBearerAuth()
@Controller()
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Roles('LOAN_OFFICER')
  @Get('products')
  listProducts(): Promise<ProductView[]> {
    return this.catalogue.listProducts();
  }

  @Roles('LOAN_OFFICER')
  @Get('applicants')
  listApplicants(): Promise<ApplicantView[]> {
    return this.catalogue.listApplicants();
  }
}
