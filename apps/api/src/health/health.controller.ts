import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { RELEASE_PROVIDER_MODE, type ProviderMode } from '@whitebank/contracts';
import { DataSource } from 'typeorm';
import { Public } from '../auth/access.decorators';
import { Edition } from '../config/edition';
import type {
  AppEnvironment,
  EditionName,
  EnvironmentVariables,
} from '../config/env.validation';

export interface HealthResponse {
  status: 'ok';
  environment: AppEnvironment;
  /** Which build this is: 1.0, or 2.0 with the borrower's journey (ADR-005). */
  edition: EditionName;
  database: 'up';
  /** Every external service in this release is a simulator; say so wherever status is shown. */
  externalServices: ProviderMode;
  checkedAt: string;
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  /**
   * Used by the staff console, the container health check and CI.
   * Public on purpose: it has to answer before anyone can sign in.
   */
  @Public()
  @Get()
  @ApiOkResponse({
    description: 'The API is running and can reach its database.',
  })
  @ApiServiceUnavailableResponse({
    description: 'The API is running but cannot reach its database.',
  })
  async check(): Promise<HealthResponse> {
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException('The database is not reachable.');
    }

    return {
      status: 'ok',
      environment: this.config.get('APP_ENV', { infer: true }),
      // Stated in both editions: it is how the two systems are told apart
      // (ADR-005 R4). Asked of the one class that reads the edition (R2),
      // made here from the configuration this controller already holds.
      edition: new Edition(this.config).name,
      database: 'up',
      externalServices: RELEASE_PROVIDER_MODE,
      checkedAt: new Date().toISOString(),
    };
  }
}
