import request from 'supertest';
import { DataSource } from 'typeorm';
import { hashToken } from '../src/auth/auth.service';
import {
  bearer,
  signIn,
  startApi,
  type TestApi,
  TestClock,
} from './support/api';

const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;
const SIGN_IN_TIME = new Date('2026-12-01T01:00:00.000Z');

/**
 * Spec: openspec/changes/add-staff-sign-in/specs/staff-access/spec.md
 * ("A session SHALL end ... eight hours after it was issued").
 *
 * The API's clock is replaced, so these tests state the lifetime exactly
 * instead of waiting for it.
 */
describe('Session lifetime (HTTP, real PostgreSQL)', () => {
  const clock = new TestClock(SIGN_IN_TIME);
  let app: TestApi;

  const currentUserStatus = async (token: string): Promise<number> =>
    (await request(app.getHttpServer()).get('/api/auth/me').set(bearer(token)))
      .status;

  beforeAll(async () => {
    app = await startApi({ clock });
  });

  beforeEach(() => {
    clock.set(SIGN_IN_TIME);
  });

  afterAll(async () => {
    await app.close();
  });

  it('issues a session that expires exactly eight hours after sign-in', async () => {
    const { expiresAt } = await signIn(app, 'paolo.tan');

    expect(new Date(expiresAt).getTime() - SIGN_IN_TIME.getTime()).toBe(
      EIGHT_HOURS_MS,
    );
  });

  it('accepts the session until the last millisecond before it expires', async () => {
    const { token } = await signIn(app, 'paolo.tan');

    clock.set(new Date(SIGN_IN_TIME.getTime() + EIGHT_HOURS_MS - 1));

    expect(await currentUserStatus(token)).toBe(200);
  });

  it('refuses the session from the moment it expires', async () => {
    const { token } = await signIn(app, 'paolo.tan');

    clock.set(new Date(SIGN_IN_TIME.getTime() + EIGHT_HOURS_MS));

    expect(await currentUserStatus(token)).toBe(401);
  });

  it('removes expired sessions the next time anyone signs in', async () => {
    const expired = await signIn(app, 'marco.bautista');
    const stored = async (): Promise<number> => {
      const rows = await app
        .get(DataSource)
        .query<{ count: string }[]>(
          'SELECT count(*) AS count FROM sessions WHERE token_hash = $1',
          [hashToken(expired.token)],
        );
      return Number(rows[0].count);
    };
    expect(await stored()).toBe(1);

    clock.set(new Date(SIGN_IN_TIME.getTime() + EIGHT_HOURS_MS));
    await signIn(app, 'ella.reyes');

    expect(await stored()).toBe(0);
  });
});
