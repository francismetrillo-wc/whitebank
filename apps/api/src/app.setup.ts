import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { toRequestValidationException } from './common/problem-details';
import { ProblemDetailsFilter } from './common/problem-details.filter';

/**
 * Request handling that must be identical in production and in tests: the
 * route prefix, input validation and the error format. main.ts and the
 * HTTP-level tests both call this, so the tests exercise the real pipeline.
 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');

  app.useGlobalPipes(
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

/** Interactive API reference at /api/docs. */
export function setupApiDocs(app: INestApplication): void {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('WhiteBank Lending API')
      .setDescription(
        'Personal loan origination: application, automated decision, referral review, approval and booking. Every external service behind this API is simulated.',
      )
      .setVersion('0.1.0')
      .build(),
  );
  SwaggerModule.setup('api/docs', app, document);
}
