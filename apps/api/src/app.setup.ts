import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { toRequestValidationException } from './common/problem-details';
import { ProblemDetailsFilter } from './common/problem-details.filter';
import { RequestShapePipe } from './common/request-shape.pipe';
import type { AppEnvironment } from './config/env.validation';

/**
 * Request handling that must be identical in production and in tests: the
 * route prefix, input validation and the error format. main.ts and the
 * HTTP-level tests both call this, so the tests exercise the real pipeline.
 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    // First, what no valid request contains (see request-shape.pipe.ts).
    new RequestShapePipe(),
    new ValidationPipe({
      // Drop nothing silently: a field the DTO does not declare is an error.
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: toRequestValidationException,
    }),
  );

  app.useGlobalFilters(new ProblemDetailsFilter());
}

/**
 * Interactive API reference at /api/docs, a developer's tool.
 *
 * It is mounted only in the local environment. The reference is served
 * outside the guards, so anywhere else it would be a public route, and the
 * only public routes are sign-in and the health check (ADR-002 R1). In any
 * other environment the address does not exist.
 *
 * Returns whether it was mounted.
 */
export function setupApiDocs(
  app: INestApplication,
  environment: AppEnvironment,
): boolean {
  if (environment !== 'local') return false;

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('WhiteBank Lending API')
      .setDescription(
        'Personal loan origination: application, automated decision, referral review, approval and booking. Every external service behind this API is simulated.',
      )
      .setVersion('0.1.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('api/docs', app, document);
  return true;
}
