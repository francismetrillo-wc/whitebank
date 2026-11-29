import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationsModule } from './applications/applications.module';
import { AuthGuard } from './auth/auth.guard';
import { AuthModule } from './auth/auth.module';
import { RateLimitGuard } from './auth/rate-limit.guard';
import { RolesGuard } from './auth/roles.guard';
import { ClockModule } from './common/clock';
import { EditionModule } from './config/edition';
import { EditionGuard } from './config/edition.guard';
import {
  type EnvironmentVariables,
  validateEnv,
} from './config/env.validation';
import { buildDataSourceOptions } from './database/typeorm.config';
import { DemoDataModule } from './demo-data/demo-data.module';
import { HealthModule } from './health/health.module';
import { LiveModule } from './live/live.module';
import { SimulatorsModule } from './simulators/simulators.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        ...buildDataSourceOptions(config.get('DATABASE_URL', { infer: true })),
        autoLoadEntities: true,
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => [
        {
          ttl: 60_000,
          limit: config.get('RATE_LIMIT_PER_MINUTE', { infer: true }),
        },
      ],
    }),
    ClockModule,
    EditionModule,
    AuthModule,
    // The one place that knows which adapter stands behind each port. In
    // this release every one is a simulator (ADR-003 R8).
    SimulatorsModule,
    ApplicationsModule,
    DemoDataModule,
    HealthModule,
    LiveModule,
  ],
  providers: [
    // Global guards run on every route, in this order:
    // 1. is this client within its rate limit?
    // 2. does this route exist in this edition? (404 in edition 1.0 for a
    //    route of edition 2.0, before anyone is asked who they are)
    // 3. who is calling?            (refused unless the route is @Public)
    // 4. may this role do this?     (refused unless the route declares it)
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: EditionGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
