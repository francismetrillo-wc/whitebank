import { Param, ParseUUIDPipe } from '@nestjs/common';
import { RequestValidationException } from './problem-details';

/**
 * The `:id` of a route, checked to be a UUID before the route runs. Anything
 * else is refused as a validation failure naming `id`, the same 400 a
 * malformed body gets, and never reaches a database query.
 */
export const IdParam = () =>
  Param(
    'id',
    new ParseUUIDPipe({
      exceptionFactory: () =>
        new RequestValidationException([
          { field: 'id', messages: ['id must be a UUID'] },
        ]),
    }),
  );
