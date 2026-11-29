import request from 'supertest';
import { DataSource } from 'typeorm';
import type { BorrowerApplicationView } from '../../src/channel/borrower-view';
import {
  clearLendingData,
  type StartOptions,
  startApi,
  type TestApi,
} from './api';

/** The channel credential the tests of edition 2.0 run with. 36 characters. */
export const CHANNEL_KEY = 'test-channel-key-0123456789-abcdefgh';

/** The header the borrower's app's backend sends. */
export const asChannel = { Authorization: `Bearer ${CHANNEL_KEY}` };

/**
 * Where the outside services are said to be when a test does not start
 * them: an address nothing listens on, so that a call made by mistake
 * fails at once and is seen.
 */
const NOWHERE = 'http://127.0.0.1:9';

/**
 * Starts the real API as edition 2.0 against the test database (ADR-005).
 * Everything else is as `startApi` starts it.
 */
export function startEditionTwo(options: StartOptions = {}): Promise<TestApi> {
  return startApi({
    ...options,
    env: {
      EDITION: '2.0',
      CUSTOMER_PROFILE_URL: NOWHERE,
      FRAUD_CHECK_URL: NOWHERE,
      ESIGNATURE_URL: NOWHERE,
      CHANNEL_API_KEY: CHANNEL_KEY,
      // A stream of changes ends soon, so that a test that only asks
      // whether a caller may open one is answered and done.
      CHANGE_STREAM_MAX_MS: '300',
      ...options.env,
    },
  });
}

/**
 * Stops an edition 2.0 API and takes away what only edition 2.0 leaves in
 * the database the test files share: the lending data, which names the
 * channel identity, and then the channel identity itself. The files that
 * test edition 1.0 then find the five staff users and nobody else, as a
 * system that only ever ran as edition 1.0 has.
 */
export async function stopEditionTwo(app: TestApi): Promise<void> {
  await clearLendingData(app);
  await app
    .get(DataSource)
    .query(`DELETE FROM users WHERE role = 'CHANNEL_APP'`);
  await app.close();
}

/** Maria Santos's application as the app sends it: F1's. */
export const mariaFromApp = (
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  customerReference: 'CUS-0001',
  requestedAmountCentavos: 15_000_000,
  requestedTenorMonths: 24,
  declaredMonthlyIncomeCentavos: 7_800_000,
  monthlyObligationsCentavos: 1_200_000,
  consentCreditBureau: true,
  consentDataProcessing: true,
  consentTerms: true,
  ...overrides,
});

/** Joel Reyes's application as the app sends it: F2's. */
export const joelFromApp = (
  overrides: Record<string, unknown> = {},
): Record<string, unknown> =>
  mariaFromApp({
    customerReference: 'CUS-0002',
    requestedAmountCentavos: 20_000_000,
    requestedTenorMonths: 36,
    declaredMonthlyIncomeCentavos: 5_600_000,
    monthlyObligationsCentavos: 600_000,
    ...overrides,
  });

/** Sends an application as the channel identity, with a safe-retry key. */
export const sendFromApp = (
  app: TestApi,
  key: string,
  body: Record<string, unknown> = mariaFromApp(),
) =>
  request(app.getHttpServer())
    .post('/api/channel/applications')
    .set(asChannel)
    .set('Idempotency-Key', key)
    .send(body);

/** A customer's applications, as the channel identity is told of them. */
export async function listForCustomer(
  app: TestApi,
  customerReference: string,
): Promise<BorrowerApplicationView[]> {
  const response = await request(app.getHttpServer())
    .get(`/api/channel/customers/${customerReference}/applications`)
    .set(asChannel)
    .expect(200);
  return response.body as BorrowerApplicationView[];
}
