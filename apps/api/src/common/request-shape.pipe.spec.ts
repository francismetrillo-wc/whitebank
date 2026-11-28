import type { ArgumentMetadata } from '@nestjs/common';
import { RequestValidationException } from './problem-details';
import {
  findShapeProblems,
  MAX_NESTING_DEPTH,
  MAX_REPORTED_PROBLEMS,
  RequestShapePipe,
} from './request-shape.pipe';

/** `levels` arrays inside one another, built without recursion. */
function nestedArrays(levels: number): unknown {
  let value: unknown = 'leaf';
  for (let level = 0; level < levels; level++) value = [value];
  return value;
}

describe('findShapeProblems', () => {
  it('accepts an ordinary request body', () => {
    const body = {
      applicant: {
        fullName: 'Maria Santos',
        monthlyIncomeCentavos: 8_500_000,
        employed: true,
        middleName: null,
        phones: ['+63 917 000 0000'],
      },
      loan: { amountCentavos: 15_000_000, tenorMonths: 24 },
    };

    expect(findShapeProblems(body)).toEqual([]);
  });

  it.each([undefined, null, 0, 42, true, '', 'paolo.tan'])(
    'accepts the plain value %p',
    (value) => {
      expect(findShapeProblems(value)).toEqual([]);
    },
  );

  describe('the NUL character', () => {
    it('is refused in a field, naming the field', () => {
      expect(
        findShapeProblems({ username: 'a\u0000b', password: 'x' }),
      ).toEqual([
        { field: 'username', messages: ['must not contain the NUL character'] },
      ]);
    });

    it('is refused in a nested field, with a dotted path and the list position', () => {
      expect(
        findShapeProblems({ applicant: { phones: ['ok', 'bad\u0000'] } }),
      ).toEqual([
        {
          field: 'applicant.phones.1',
          messages: ['must not contain the NUL character'],
        },
      ]);
    });

    it('is refused in a single named value, such as a route parameter', () => {
      expect(findShapeProblems('abc\u0000', 'id', 'param')).toEqual([
        { field: 'id', messages: ['must not contain the NUL character'] },
      ]);
    });

    it('is refused in a field name, without repeating the name', () => {
      const problems = findShapeProblems({
        applicant: { ['bad\u0000name']: 1 },
      });

      expect(problems).toEqual([
        {
          field: 'applicant',
          messages: ['must not have a field name containing the NUL character'],
        },
      ]);
      expect(JSON.stringify(problems)).not.toContain('\\u0000');
    });

    it('names the whole value when the problem is at its top level', () => {
      expect(findShapeProblems({ ['\u0000']: 1 }, '', 'query')).toEqual([
        {
          field: 'query',
          messages: ['must not have a field name containing the NUL character'],
        },
      ]);
    });
  });

  describe('nesting', () => {
    it('is accepted up to the limit', () => {
      // The outermost container is level 0, so this is the deepest allowed.
      expect(findShapeProblems(nestedArrays(MAX_NESTING_DEPTH))).toEqual([]);
    });

    it('is refused one level past the limit', () => {
      const problems = findShapeProblems(
        { username: nestedArrays(MAX_NESTING_DEPTH) },
        '',
      );

      expect(problems).toHaveLength(1);
      expect(problems[0].messages).toEqual(['is nested too deeply']);
      expect(problems[0].field).toMatch(/^username(\.0)+$/);
    });

    it('is refused at a depth that would exhaust the stack of a recursive walk', () => {
      const problems = findShapeProblems(nestedArrays(200_000));

      expect(problems).toHaveLength(1);
      expect(problems[0].messages).toEqual(['is nested too deeply']);
    });
  });

  it('reports a limited number of problems however many there are', () => {
    const body = { values: Array.from({ length: 5_000 }, () => '\u0000') };

    expect(findShapeProblems(body)).toHaveLength(MAX_REPORTED_PROBLEMS);
  });
});

describe('RequestShapePipe', () => {
  const pipe = new RequestShapePipe();
  const body: ArgumentMetadata = { type: 'body' };

  it('passes a sound value through unchanged', () => {
    const value = { username: 'paolo.tan' };

    expect(pipe.transform(value, body)).toBe(value);
  });

  it('refuses an unsound body as a validation failure listing the field', () => {
    let thrown: unknown;
    try {
      pipe.transform({ username: 'a\u0000b' }, body);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(RequestValidationException);
    expect((thrown as RequestValidationException).getStatus()).toBe(400);
    expect((thrown as RequestValidationException).fieldErrors).toEqual([
      { field: 'username', messages: ['must not contain the NUL character'] },
    ]);
  });

  it('names a route parameter by its name', () => {
    expect(() =>
      pipe.transform('x\u0000', { type: 'param', data: 'id' }),
    ).toThrow(RequestValidationException);
  });

  it('leaves alone what the API itself attached to the request', () => {
    // For example the signed-in user from @CurrentUser().
    const user = { fullName: 'never from the caller\u0000' };

    expect(pipe.transform(user, { type: 'custom' })).toBe(user);
  });
});
