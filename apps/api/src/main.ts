import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp, setupApiDocs } from './app.setup';
import type { EnvironmentVariables } from './config/env.validation';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config: ConfigService<EnvironmentVariables, true> =
    app.get(ConfigService);
  const environment = config.get('APP_ENV', { infer: true });
  const port = config.get('PORT', { infer: true });

  configureApp(app);
  const docsMounted = setupApiDocs(app, environment);
  app.enableShutdownHooks();

  // 0.0.0.0 so the API is reachable from other containers, not only localhost.
  await app.listen(port, '0.0.0.0');
  Logger.log(
    `API listening on port ${port} (environment: ${environment}, API reference: ${docsMounted ? 'on' : 'off'})`,
    'Bootstrap',
  );
}

void bootstrap();
