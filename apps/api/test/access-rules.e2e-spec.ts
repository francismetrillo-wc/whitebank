import { Controller, Get } from '@nestjs/common';
import request from 'supertest';
import { Public, Roles } from '../src/auth/access.decorators';
import type { ProblemDetails } from '../src/common/problem-details';
import { bearer, signIn, startApi, type TestApi } from './support/api';

/**
 * Routes that exist only in this test, each written the way a mistake would
 * be made. They sit behind the same global guards as every real route.
 */
@Controller('probe')
class ProbeController {
  /** A developer forgot the access rule. */
  @Get('undeclared')
  undeclared() {
    return { reached: true };
  }

  @Roles('APPROVER')
  @Get('approvers-only')
  approversOnly() {
    return { reached: true };
  }

  /** Contradicts itself: public and restricted at once. */
  @Public()
  @Roles('APPROVER')
  @Get('public-and-restricted')
  publicAndRestricted() {
    return { reached: true };
  }
}

/** A developer marked the whole controller public, then restricted one route in it. */
@Public()
@Controller('probe-public-class')
class PublicClassProbeController {
  @Roles('APPROVER')
  @Get('approvers-only')
  approversOnly() {
    return { reached: true };
  }

  @Get('undeclared')
  undeclared() {
    return { reached: true };
  }
}

/** A developer restricted the whole controller, then marked one route in it public. */
@Roles('APPROVER')
@Controller('probe-restricted-class')
class RestrictedClassProbeController {
  @Public()
  @Get('marked-public')
  markedPublic() {
    return { reached: true };
  }

  /** No rule of its own: the controller's rule applies. */
  @Get('inherits')
  inherits() {
    return { reached: true };
  }
}

/** Spec: openspec/changes/add-staff-sign-in/specs/staff-access/spec.md */
describe('Access is denied by default (HTTP, real PostgreSQL)', () => {
  let app: TestApi;

  beforeAll(async () => {
    app = await startApi({
      controllers: [
        ProbeController,
        PublicClassProbeController,
        RestrictedClassProbeController,
      ],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const expectProblem = (
    response: request.Response,
    status: number,
    type: string,
  ) => {
    expect(response.status).toBe(status);
    expect(response.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    expect((response.body as ProblemDetails).type).toBe(type);
    expect(response.body).not.toHaveProperty('reached');
  };
  const expectNotPermitted = (response: request.Response) =>
    expectProblem(response, 403, '/problems/not-permitted');
  const expectNotSignedIn = (response: request.Response) =>
    expectProblem(response, 401, '/problems/not-signed-in');

  it('refuses a route with no access rule, even for a signed-in approver', async () => {
    const { token } = await signIn(app, 'rina.aquino');

    expectNotPermitted(
      await request(app.getHttpServer())
        .get('/api/probe/undeclared')
        .set(bearer(token)),
    );
  });

  it('refuses a loan officer on a route for approvers only', async () => {
    const { token } = await signIn(app, 'paolo.tan');

    expectNotPermitted(
      await request(app.getHttpServer())
        .get('/api/probe/approvers-only')
        .set(bearer(token)),
    );
  });

  it('lets an approver through on a route for approvers only', async () => {
    const { token } = await signIn(app, 'ben.castro');

    const response = await request(app.getHttpServer())
      .get('/api/probe/approvers-only')
      .set(bearer(token))
      .expect(200);

    expect(response.body).toEqual({ reached: true });
  });

  it('asks an anonymous caller to sign in before saying anything about the route', async () => {
    expectNotSignedIn(
      await request(app.getHttpServer()).get('/api/probe/approvers-only'),
    );
  });

  it('applies a rule declared on a controller to a route with none of its own', async () => {
    const officer = await signIn(app, 'paolo.tan');
    expectNotPermitted(
      await request(app.getHttpServer())
        .get('/api/probe-restricted-class/inherits')
        .set(bearer(officer.token)),
    );

    const approver = await signIn(app, 'ben.castro');
    await request(app.getHttpServer())
      .get('/api/probe-restricted-class/inherits')
      .set(bearer(approver.token))
      .expect(200);
  });

  describe('a mistaken @Public() cannot open a route', () => {
    it('treats a route marked both public and restricted as restricted', async () => {
      expectNotSignedIn(
        await request(app.getHttpServer()).get(
          '/api/probe/public-and-restricted',
        ),
      );

      const { token } = await signIn(app, 'paolo.tan');
      expectNotPermitted(
        await request(app.getHttpServer())
          .get('/api/probe/public-and-restricted')
          .set(bearer(token)),
      );
    });

    it('treats a route marked public inside a role-restricted controller as restricted', async () => {
      expectNotSignedIn(
        await request(app.getHttpServer()).get(
          '/api/probe-restricted-class/marked-public',
        ),
      );

      const officer = await signIn(app, 'paolo.tan');
      expectNotPermitted(
        await request(app.getHttpServer())
          .get('/api/probe-restricted-class/marked-public')
          .set(bearer(officer.token)),
      );

      const approver = await signIn(app, 'rina.aquino');
      await request(app.getHttpServer())
        .get('/api/probe-restricted-class/marked-public')
        .set(bearer(approver.token))
        .expect(200);
    });

    it('ignores @Public() on a controller class: its restricted route stays restricted', async () => {
      expectNotSignedIn(
        await request(app.getHttpServer()).get(
          '/api/probe-public-class/approvers-only',
        ),
      );

      const { token } = await signIn(app, 'marco.bautista');
      expectNotPermitted(
        await request(app.getHttpServer())
          .get('/api/probe-public-class/approvers-only')
          .set(bearer(token)),
      );
    });

    it('ignores @Public() on a controller class: its undeclared route is refused', async () => {
      expectNotSignedIn(
        await request(app.getHttpServer()).get(
          '/api/probe-public-class/undeclared',
        ),
      );

      const { token } = await signIn(app, 'rina.aquino');
      expectNotPermitted(
        await request(app.getHttpServer())
          .get('/api/probe-public-class/undeclared')
          .set(bearer(token)),
      );
    });
  });

  it('keeps the health check open without a session', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
  });
});
