import {
  type ArgumentMetadata,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import { type FieldError, RequestValidationException } from './problem-details';

/** Deeper than any request this API defines. */
export const MAX_NESTING_DEPTH = 10;

/** Enough to be useful; the answer must not grow with the size of a bad request. */
export const MAX_REPORTED_PROBLEMS = 10;

const NUL = '\u0000';

/**
 * Finds two things no valid request contains. Both would otherwise pass the
 * DTO checks and fail further in, as a server error:
 *
 * - The NUL character. PostgreSQL cannot store it in text or in JSON, so a
 *   string carrying one fails inside the query.
 * - Values nested deeper than MAX_NESTING_DEPTH. The validation library walks
 *   a value recursively and runs out of stack after a few thousand levels,
 *   which fit easily within the 100 kB a request body may have.
 *
 * Returns one entry per offending field, at most MAX_REPORTED_PROBLEMS. The
 * walk keeps its own list of what is left to visit instead of recursing, so
 * it cannot run out of stack itself, and it never looks below the depth limit.
 *
 * @param rootPath name of the value when it is a single named input, such as
 *   a route parameter; empty for a whole body or query
 * @param rootName what to call the value in a problem at its top level when
 *   rootPath is empty
 */
export function findShapeProblems(
  value: unknown,
  rootPath = '',
  rootName = 'body',
): FieldError[] {
  const problems: FieldError[] = [];
  const report = (path: string, message: string) =>
    problems.push({ field: path || rootName, messages: [message] });

  const toVisit: { value: unknown; path: string; depth: number }[] = [
    { value, path: rootPath, depth: 0 },
  ];

  for (
    let next = 0;
    next < toVisit.length && problems.length < MAX_REPORTED_PROBLEMS;
    next++
  ) {
    const current = toVisit[next];

    if (typeof current.value === 'string') {
      if (current.value.includes(NUL)) {
        report(current.path, 'must not contain the NUL character');
      }
      continue;
    }
    if (typeof current.value !== 'object' || current.value === null) continue;

    if (current.depth >= MAX_NESTING_DEPTH) {
      report(current.path, 'is nested too deeply');
      continue;
    }

    for (const [key, child] of Object.entries(current.value)) {
      if (key.includes(NUL)) {
        report(
          current.path,
          'must not have a field name containing the NUL character',
        );
        continue;
      }
      toVisit.push({
        value: child,
        path: current.path ? `${current.path}.${key}` : key,
        depth: current.depth + 1,
      });
    }
  }

  return problems;
}

/**
 * First global pipe: runs on every body, query and route parameter before
 * the DTO validation, and refuses with the same 400 problem document.
 */
@Injectable()
export class RequestShapePipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    // "custom" is a value the API put on the request itself, such as the signed-in user.
    if (metadata.type === 'custom') return value;

    const problems = findShapeProblems(
      value,
      metadata.data ?? '',
      metadata.type,
    );
    if (problems.length > 0) throw new RequestValidationException(problems);
    return value;
  }
}
