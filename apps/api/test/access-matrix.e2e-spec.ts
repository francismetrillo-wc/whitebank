import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import {
  PROBLEM_TYPES,
  type ProblemDetails,
} from '../src/common/problem-details';
import {
  bearer,
  clearLendingData,
  signIn,
  signInEveryone,
  STAFF,
  type StaffName,
  startApi,
  type TestApi,
} from './support/api';
import {
  CHANNEL_KEY,
  startEditionTwo,
  stopEditionTwo,
} from './support/edition-two';

/**
 * Who may call what: every route of the API, called by each of the five
 * seeded users and by a caller with no session.
 *
 * What is tested is the "Who" column of the route table in the README.
 * Another test (readme.e2e-spec.ts) holds that table against the API's own
 * list of routes, so a route cannot be added without a row, and this test
 * holds every row against what the API does. A route whose access rule is
 * changed, or left out, fails here, whatever role it is opened to.
 *
 * Each call carries nothing and names an application, a record or a service
 * that does not exist. That is enough: the role is decided before anything
 * else about a request is looked at (ADR-002 R1), so a caller who may not
 * use a route is refused the same way whatever they send. A caller who may
 * use it gets past that point, and is then answered with whatever fits a
 * request about nothing: not found, not well formed, or an empty list.
 *
 * Since ADR-005 the table also holds the routes of edition 2.0, which are
 * for the borrower's app. The whole table is therefore called twice: in an
 * edition 1.0 system, where those routes answer 404 to everyone and every
 * other route is as it always was; and in an edition 2.0 system, where the
 * app's credential is a caller too, admitted to its own routes and to no
 * other.
 *
 * Specs: openspec/specs/staff-access/spec.md ("Access is denied by
 * default"), openspec/specs/loan-applications/spec.md ("Capturing is for
 * loan officers, and opening depends on how far an application has come"),
 * openspec/specs/credit-decision/spec.md ("Only loan officers see and run
 * decisions"), openspec/specs/referral-review/spec.md ("Review is by role")
 * and openspec/specs/booking/spec.md ("Booking is by role"). ADR-002 R1.
 */

/** A caller: one of the seeded users, the borrower's app, or nobody. */
type Caller = StaffName | 'nobody' | 'app';
const CALLERS: Caller[] = ['paolo', 'rina', 'ben', 'marco', 'ella', 'nobody'];
/** How the README ends the "Who" of a route that exists in edition 2.0 only. */
const EDITION_TWO_ONLY = ', in edition 2.0 only';
/** How the README words the borrower's app. */
const THE_APP = "the borrower's app";
const EVERYONE = Object.keys(STAFF) as StaffName[];

/** The words of the README's "Who" column, and the users they mean. */
const WHO: Record<string, StaffName[]> = {
  'loan officer': ['paolo'],
  approver: ['rina', 'ben'],
  'loan operations': ['marco'],
  'loan operations supervisor': ['ella'],
  'any signed-in user': EVERYONE,
};

interface Route {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  /** The cell as the README words it. */
  who: string;
  /** Needs no session. */
  open: boolean;
  /** The users whose role may use the route. */
  allowed: StaffName[];
  /** For the borrower's app and nobody else. */
  forTheApp: boolean;
  /** A route of edition 2.0: in edition 1.0 it answers 404 to everyone. */
  editionTwoOnly: boolean;
}

/**
 * The route table of the README. A cell names one or more roles, divided
 * by commas or semicolons; a role may be followed by a condition ("once it
 * is approved"), which is about the application and not about the role.
 */
function routesOfTheReadme(): Route[] {
  const readme = readFileSync(
    join(__dirname, '..', '..', '..', 'README.md'),
    'utf8',
  );
  return [
    ...readme.matchAll(
      /^\| `(GET|POST|PATCH|PUT|DELETE) (\/api\/[^`]+)` \| ([^|]+) \|/gm,
    ),
  ].map(([, method, path, cell]) => {
    const editionTwoOnly = cell.trim().endsWith(EDITION_TWO_ONLY);
    const who = cell.trim();
    const named = editionTwoOnly ? who.slice(0, -EDITION_TWO_ONLY.length) : who;
    const route = { method, path, who, editionTwoOnly };
    if (named === 'anyone') {
      return {
        ...route,
        open: true,
        allowed: EVERYONE,
        forTheApp: false,
      } as Route;
    }
    if (named === THE_APP) {
      return { ...route, open: false, allowed: [], forTheApp: true } as Route;
    }
    const roles = named
      .split(';')
      // What follows "once" is a condition on the application.
      .map((part) => part.split(', once')[0])
      .flatMap((part) => part.split(/,| and /))
      .map((role) => role.trim());
    const allowed = roles.flatMap((role) => {
      if (!(role in WHO)) {
        throw new Error(
          `The README gives "${role}" as who may use ${method} ${path}, which this test does not know.`,
        );
      }
      return WHO[role];
    });
    return { ...route, open: false, allowed, forTheApp: false } as Route;
  });
}

describe.each([
  ['1.0', CALLERS],
  ['2.0', [...CALLERS, 'app'] as Caller[]],
] as const)(
  'Access: every route, as every role, in edition %s (HTTP, real PostgreSQL)',
  (edition, callers) => {
    const routes = routesOfTheReadme();
    let app: TestApi;
    let tokens: Record<StaffName, string>;

    beforeAll(async () => {
      app = edition === '2.0' ? await startEditionTwo() : await startApi();
      await clearLendingData(app);
      tokens = await signInEveryone(app);
    });

    afterAll(async () => {
      // A loan officer's call to create an application may have made a draft.
      await clearLendingData(app);
      if (edition === '2.0') await stopEditionTwo(app);
      else await app.close();
    });

    /** The route, with something that does not exist in each place it names. */
    const addressOf = (route: Route): string =>
      route.path
        .replace(':id', randomUUID())
        .replace(':service', 'NO_SUCH_SERVICE')
        .replace(':customerReference', 'CUS-9999');

    const call = async (
      route: Route,
      token: string | null,
    ): Promise<{ status: number; type: string | undefined }> => {
      const http = request(app.getHttpServer());
      const address = addressOf(route);
      const sending =
        route.method === 'GET'
          ? http.get(address)
          : route.method === 'POST'
            ? http.post(address)
            : route.method === 'PATCH'
              ? http.patch(address)
              : route.method === 'PUT'
                ? http.put(address)
                : http.delete(address);
      if (token) void sending.set(bearer(token));
      const response = await (route.method === 'GET'
        ? sending
        : sending.send({}));
      return {
        status: response.status,
        type: (response.body as Partial<ProblemDetails> | undefined)?.type,
      };
    };

    it('reads a table that covers the whole API, and every role', () => {
      // Enough rows to be the table, and each role named in it somewhere.
      expect(routes.length).toBeGreaterThanOrEqual(27);
      for (const user of EVERYONE) {
        expect([
          user,
          routes.some((route) => !route.open && route.allowed.includes(user)),
        ]).toEqual([user, true]);
      }
      // Some route refuses each role, so that a refusal is tested for each.
      for (const user of EVERYONE) {
        expect([
          user,
          routes.some((route) => !route.allowed.includes(user)),
        ]).toEqual([user, true]);
      }
      // And the borrower's app has routes of its own.
      expect(routes.filter((route) => route.forTheApp).length).toBeGreaterThan(
        0,
      );
    });

    describe.each(
      routes.map((route) => [`${route.method} ${route.path}`, route]),
    )('%s', (_name, route) => {
      it.each(callers)(`as %s (the README says: ${route.who})`, async (who) => {
        // Signing out ends the session it is called with, so that call
        // gets a session of its own.
        const token =
          who === 'nobody'
            ? null
            : who === 'app'
              ? CHANNEL_KEY
              : route.path === '/api/auth/sign-out'
                ? (await signIn(app, STAFF[who])).token
                : tokens[who];
        const answer = await call(route, token);
        const mayCall =
          who === 'app'
            ? route.forTheApp || route.open
            : who !== 'nobody' && route.allowed.includes(who);

        if (route.editionTwoOnly && edition === '1.0') {
          // A route of edition 2.0 is not there in edition 1.0, whoever
          // asks (ADR-005 R3).
          expect(answer).toEqual({
            status: 404,
            type: PROBLEM_TYPES.notFound,
          });
        } else if (who === 'nobody' && !route.open) {
          expect(answer).toEqual({
            status: 401,
            type: PROBLEM_TYPES.notSignedIn,
          });
        } else if (who !== 'nobody' && !mayCall) {
          expect(answer).toEqual({
            status: 403,
            type: PROBLEM_TYPES.notPermitted,
          });
        } else {
          // Past the access rule: whatever the answer to a request about
          // nothing is, it is not a refusal of the caller.
          expect(answer.type).not.toBe(PROBLEM_TYPES.notSignedIn);
          expect(answer.type).not.toBe(PROBLEM_TYPES.notPermitted);
          expect(answer.status).not.toBe(403);
        }
      });
    });
  },
);
