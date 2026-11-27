import request from 'supertest';
import { DataSource } from 'typeorm';
import { hashToken } from '../src/auth/auth.service';
import type { SignInResponse } from '../src/auth/sign-in.dto';
import type { AuthenticatedUser } from '../src/auth/staff';
import type { ProblemDetails } from '../src/common/problem-details';
import { DEMO_USERS } from '../src/demo-data/demo-users';
import {
  bearer,
  demoPassword,
  signIn,
  startApi,
  type TestApi,
} from './support/api';

/** Spec: openspec/changes/add-staff-sign-in/specs/staff-access/spec.md */
describe('Staff access (HTTP, real PostgreSQL)', () => {
  let app: TestApi;
  let database: DataSource;

  const countRows = async (table: 'users' | 'sessions'): Promise<number> => {
    const rows = await database.query<{ count: string }[]>(
      `SELECT count(*) AS count FROM ${table}`,
    );
    return Number(rows[0].count);
  };

  beforeAll(async () => {
    app = await startApi();
    database = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('seeded staff users', () => {
    it('lets every seeded user sign in, with their name, role and limit', async () => {
      for (const seeded of DEMO_USERS) {
        const session = await signIn(app, seeded.username);

        expect(session.token).toEqual(expect.any(String));
        expect(session.user).toMatchObject(seeded);
      }
    });

    it('still has the same five users, with the same ids, after starting a second time', async () => {
      const userIds = () =>
        database.query<{ id: string; username: string }[]>(
          'SELECT id, username FROM users ORDER BY username',
        );
      const before = await userIds();

      const second = await startApi();
      try {
        expect(await countRows('users')).toBe(5);
        // Later records point at a user by id, so a restart must not issue new ones.
        expect(await userIds()).toEqual(before);
        await signIn(second, 'paolo.tan');
      } finally {
        await second.close();
      }
    });

    it('never puts password data in a response', async () => {
      const session = await signIn(app, 'paolo.tan');
      const me = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set(bearer(session.token))
        .expect(200);

      for (const body of [session, me.body as AuthenticatedUser]) {
        const text = JSON.stringify(body);
        expect(text).not.toMatch(/password/i);
        expect(text).not.toContain('scrypt');
        expect(text).not.toContain(demoPassword());
      }
    });
  });

  describe('sign-in', () => {
    it('signs a loan officer in with no authority limit', async () => {
      const { user, expiresAt } = await signIn(app, 'paolo.tan');

      expect(user).toMatchObject({
        fullName: 'Paolo Tan',
        role: 'LOAN_OFFICER',
        authorityLimitCentavos: null,
      });
      expect(new Date(expiresAt).getTime()).toBeGreaterThan(Date.now());
    });

    it("returns each approver's authority limit in centavos", async () => {
      const rina = await signIn(app, 'rina.aquino');
      const ben = await signIn(app, 'ben.castro');

      expect(rina.user.role).toBe('APPROVER');
      expect(rina.user.authorityLimitCentavos).toBe(100_000_000);
      expect(ben.user.authorityLimitCentavos).toBe(25_000_000);
    });

    it('refuses a wrong password and issues no session', async () => {
      const sessionsBefore = await countRows('sessions');

      const response = await request(app.getHttpServer())
        .post('/api/auth/sign-in')
        .send({ username: 'paolo.tan', password: 'not-the-password' })
        .expect(401);

      expect(response.headers['content-type']).toMatch(
        /application\/problem\+json/,
      );
      expect(response.body as ProblemDetails).toMatchObject({
        type: '/problems/invalid-credentials',
        status: 401,
      });
      expect(await countRows('sessions')).toBe(sessionsBefore);
    });

    it('answers an unknown username exactly as it answers a wrong password', async () => {
      const wrongPassword = await request(app.getHttpServer())
        .post('/api/auth/sign-in')
        .send({ username: 'paolo.tan', password: 'not-the-password' })
        .expect(401);
      const unknownUser = await request(app.getHttpServer())
        .post('/api/auth/sign-in')
        .send({ username: 'nobody', password: demoPassword() })
        .expect(401);

      expect(unknownUser.body).toEqual(wrongPassword.body);
    });

    it('refuses a request with no password, naming the field', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/sign-in')
        .send({ username: 'paolo.tan' })
        .expect(400);

      const problem = response.body as ProblemDetails;
      expect(problem.type).toBe('/problems/validation-failed');
      expect(problem.errors?.map((error) => error.field)).toEqual(['password']);
    });

    it('refuses a request with a field it does not know, naming the field', async () => {
      const sessionsBefore = await countRows('sessions');

      const response = await request(app.getHttpServer())
        .post('/api/auth/sign-in')
        .send({
          username: 'paolo.tan',
          password: demoPassword(),
          role: 'APPROVER',
        })
        .expect(400);

      const problem = response.body as ProblemDetails;
      expect(problem.type).toBe('/problems/validation-failed');
      expect(problem.errors?.map((error) => error.field)).toEqual(['role']);
      expect(await countRows('sessions')).toBe(sessionsBefore);
    });
  });

  describe('sessions', () => {
    const expectNotSignedIn = (response: request.Response) => {
      expect(response.status).toBe(401);
      expect(response.headers['content-type']).toMatch(
        /application\/problem\+json/,
      );
      expect((response.body as ProblemDetails).type).toBe(
        '/problems/not-signed-in',
      );
    };

    it('refuses a request without a session', async () => {
      expectNotSignedIn(await request(app.getHttpServer()).get('/api/auth/me'));
    });

    it('refuses a session token that was never issued', async () => {
      expectNotSignedIn(
        await request(app.getHttpServer())
          .get('/api/auth/me')
          .set(bearer('a-token-nobody-was-ever-given')),
      );
    });

    it('returns the signed-in user', async () => {
      const { token } = await signIn(app, 'marco.bautista');

      const response = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set(bearer(token))
        .expect(200);

      expect(response.body as AuthenticatedUser).toMatchObject({
        fullName: 'Marco Bautista',
        role: 'LOAN_OPS',
      });
    });

    it('ends the session on sign-out', async () => {
      const { token } = await signIn(app, 'ella.reyes');

      await request(app.getHttpServer())
        .post('/api/auth/sign-out')
        .set(bearer(token))
        .expect(204);

      expectNotSignedIn(
        await request(app.getHttpServer())
          .get('/api/auth/me')
          .set(bearer(token)),
      );
    });

    it('refuses a session that has expired', async () => {
      const { token }: SignInResponse = await signIn(app, 'paolo.tan');
      // Move this one session's expiry into the past, as if eight hours had gone by.
      await database.query(
        `UPDATE sessions SET expires_at = now() - interval '1 second' WHERE token_hash = $1`,
        [hashToken(token)],
      );

      expectNotSignedIn(
        await request(app.getHttpServer())
          .get('/api/auth/me')
          .set(bearer(token)),
      );
    });
  });
});
