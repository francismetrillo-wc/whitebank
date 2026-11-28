import { ForbiddenException } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import {
  flattenValidationErrors,
  ProblemException,
  toProblemDetails,
  toRequestValidationException,
} from './problem-details';

describe('toProblemDetails', () => {
  it('gives a refusal its own stable type and title', () => {
    const problem = toProblemDetails(
      new ProblemException(
        403,
        '/problems/not-permitted',
        'Not permitted',
        'Your role cannot do this.',
      ),
      '/api/applications/1/approve',
    );

    expect(problem).toEqual({
      type: '/problems/not-permitted',
      title: 'Not permitted',
      status: 403,
      detail: 'Your role cannot do this.',
      instance: '/api/applications/1/approve',
    });
  });

  it('lists the fields a business refusal is about', () => {
    const problem = toProblemDetails(
      new ProblemException(
        422,
        '/problems/outside-product-limits',
        'Outside the product limits',
        'The amount is outside what this product allows.',
        [
          {
            field: 'requestedAmountCentavos',
            messages: ['must be between ₱20,000.00 and ₱500,000.00'],
          },
        ],
      ),
      '/api/applications',
    );

    expect(problem).toEqual({
      type: '/problems/outside-product-limits',
      title: 'Outside the product limits',
      status: 422,
      detail: 'The amount is outside what this product allows.',
      instance: '/api/applications',
      errors: [
        {
          field: 'requestedAmountCentavos',
          messages: ['must be between ₱20,000.00 and ₱500,000.00'],
        },
      ],
    });
  });

  it('leaves the field list out of a refusal that is not about a field', () => {
    const problem = toProblemDetails(
      new ProblemException(
        409,
        '/problems/wrong-state',
        'Wrong state',
        'This application has already been submitted.',
      ),
      '/api/applications/1/submit',
    );

    expect(problem).not.toHaveProperty('errors');
  });

  it('maps an HTTP exception to a plain problem with the standard title', () => {
    const problem = toProblemDetails(
      new ForbiddenException('Only an approver can approve a loan.'),
      '/api/applications/1/approve',
    );

    expect(problem).toEqual({
      type: 'about:blank',
      title: 'Forbidden',
      status: 403,
      detail: 'Only an approver can approve a loan.',
      instance: '/api/applications/1/approve',
    });
  });

  it('lists each invalid field on a validation failure', () => {
    const errors: ValidationError[] = [
      {
        property: 'amountCentavos',
        constraints: { isInt: 'amountCentavos must be an integer number' },
      },
    ];

    const problem = toProblemDetails(
      toRequestValidationException(errors),
      '/api/applications',
    );

    expect(problem.type).toBe('/problems/validation-failed');
    expect(problem.status).toBe(400);
    expect(problem.errors).toEqual([
      {
        field: 'amountCentavos',
        messages: ['amountCentavos must be an integer number'],
      },
    ]);
  });

  it('keeps the 4xx status of an error raised by middleware, without its message', () => {
    // What the body parser throws for a request body over the size limit.
    const tooLarge = Object.assign(new Error('request entity too large'), {
      status: 413,
      statusCode: 413,
    });

    expect(toProblemDetails(tooLarge, '/api/applications')).toEqual({
      type: 'about:blank',
      title: 'Payload Too Large',
      status: 413,
      instance: '/api/applications',
    });
  });

  it('does not trust a 5xx status claimed by a foreign error', () => {
    const upstream = Object.assign(new Error('upstream pool exhausted'), {
      statusCode: 503,
    });

    const problem = toProblemDetails(upstream, '/api/applications');

    expect(problem.status).toBe(500);
    expect(JSON.stringify(problem)).not.toContain('pool');
  });

  it('never sends the message of an unexpected error to the caller', () => {
    const problem = toProblemDetails(
      new Error('relation "applications" does not exist'),
      '/api/applications',
    );

    expect(problem.status).toBe(500);
    expect(problem.title).toBe('Internal Server Error');
    expect(JSON.stringify(problem)).not.toContain('relation');
  });
});

describe('flattenValidationErrors', () => {
  it('uses a dotted path for nested fields', () => {
    const errors: ValidationError[] = [
      {
        property: 'applicant',
        children: [
          {
            property: 'monthlyIncomeCentavos',
            constraints: {
              min: 'monthlyIncomeCentavos must not be less than 1',
            },
          },
        ],
      },
    ];

    expect(flattenValidationErrors(errors)).toEqual([
      {
        field: 'applicant.monthlyIncomeCentavos',
        messages: ['monthlyIncomeCentavos must not be less than 1'],
      },
    ]);
  });
});
