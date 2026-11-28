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
import type {
  AppEnvironment,
  EnvironmentVariables,
} from '../config/env.validation';

export interface HealthResponse {
  status: 'ok';
  environment: AppEnvironment;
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
      database: 'up',
      externalServices: RELEASE_PROVIDER_MODE,
      checkedAt: new Date().toISOString(),
    };
  }
}
