import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp, setupApiDocs } from './app.setup';
import type { EnvironmentVariables } from './config/env.validation';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  setupApiDocs(app);
  app.enableShutdownHooks();

  const config: ConfigService<EnvironmentVariables, true> =
    app.get(ConfigService);
  const port = config.get('PORT', { infer: true });

  // 0.0.0.0 so the API is reachable from other containers, not only localhost.
  await app.listen(port, '0.0.0.0');
  Logger.log(
    `API listening on port ${port} (environment: ${config.get('APP_ENV', { infer: true })})`,
    'Bootstrap',
  );
}

void bootstrap();
