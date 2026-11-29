import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ConfigService } from '@nestjs/config';
import { ProviderUnavailableError } from '@whitebank/contracts';
import type { EnvironmentVariables } from '../config/env.validation';
import { HttpCustomerProfile } from './http-customer-profile';
import { HttpFraudCheck } from './http-fraud-check';
import { baseOf } from './outside-http';

/**
 * The adapters to the fraud check and the customer profile service, against
 * a service that answers as a test says: what they do with an answer that
 * is not well formed, with an outage and with silence. (Against the real
 * simulated services they are tested over HTTP, in
 * test/decisions-v2.e2e-spec.ts.)
 *
 * An answer comes from outside lending, so nothing about it is assumed. One
 * that cannot be used is thrown as an error, which the decision turns into
 * "the service did not answer" and a referral, never into a figure in a
 * decision record.
 */
const SUBJECT = {
  reference: 'APL-0001',
  fullName: 'Maria Santos',
  dateOfBirth: '1995-03-14',
};
const PROFILE = {
  customerReference: 'CUS-0001',
  fullName: 'Maria Santos',
  monthlyIncomeCentavos: 7_800_000,
  monthlyObligationsCentavos: 1_200_000,
  account: { accountReference: 'SAV-10004821', balanceCentavos: 4_235_075 },
};

type Answer =
  | { status: number; body?: unknown; raw?: string; location?: string }
  | 'SILENCE'
  // The status and the start of an answer, and then nothing more.
  | 'STALL';

describe('the adapters to the outside services', () => {
  let server: Server;
  let address = '';
  let answer: Answer = { status: 200, body: {} };
  const asked: { method?: string; url?: string; body: string }[] = [];

  beforeAll(async () => {
    server = createServer((request, response) => {
      let body = '';
      request.on('data', (chunk: Buffer) => (body += chunk.toString()));
      request.on('end', () => {
        asked.push({ method: request.method, url: request.url, body });
        if (answer === 'SILENCE') return;
        if (answer === 'STALL') {
          response.writeHead(200, { 'Content-Type': 'application/json' });
          response.write('{"flagged":');
          return;
        }
        response.writeHead(answer.status, {
          'Content-Type': 'application/json',
          ...(answer.location ? { Location: answer.location } : {}),
        });
        response.end(answer.raw ?? JSON.stringify(answer.body ?? {}));
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', () => resolve()),
    );
    address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  beforeEach(() => {
    asked.length = 0;
  });
  afterAll(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const config = (waitMs = 2_000, base = () => address) =>
    ({
      get: (key: keyof EnvironmentVariables) =>
        key === 'PROVIDER_TIMEOUT_MS' ? waitMs : base(),
    }) as unknown as ConfigService<EnvironmentVariables, true>;
  const fraud = (waitMs?: number) => new HttpFraudCheck(config(waitMs));
  const profile = (waitMs?: number) => new HttpCustomerProfile(config(waitMs));
  const unavailable = (reason: string): unknown =>
    expect.objectContaining({ name: 'ProviderUnavailableError', reason });

  describe('the fraud check', () => {
    it('hands on a clear answer and a flag, labelled by lending as simulated, and sends the subject', async () => {
      answer = { status: 200, body: { reference: 'APL-0001', flagged: false } };
      expect(await fraud().check(SUBJECT)).toEqual({
        provider: { provider: 'simulated-fraud-check', mode: 'simulated' },
        flagged: false,
      });
      expect(asked[0]).toMatchObject({ method: 'POST', url: '/checks' });
      expect(JSON.parse(asked[0].body)).toEqual(SUBJECT);

      // The label is lending's own, whatever the service says of itself.
      answer = {
        status: 200,
        body: {
          flagged: true,
          provider: { provider: 'a-real-bureau', mode: 'live' },
        },
      };
      expect(await fraud().check(SUBJECT)).toEqual({
        provider: { provider: 'simulated-fraud-check', mode: 'simulated' },
        flagged: true,
      });
    });

    it.each<[string, Answer]>([
      [
        'a flag that is not yes or no',
        { status: 200, body: { flagged: 'no' } },
      ],
      ['no flag at all', { status: 200, body: {} }],
      ['a list', { status: 200, body: [{ flagged: false }] }],
      ['something that is not JSON', { status: 200, raw: 'clear' }],
      [
        'a refusal',
        { status: 400, body: { error: 'A check needs a reference.' } },
      ],
      ['a failure of its own', { status: 500, body: { error: 'x' } }],
    ])('refuses %s as an answer', async (_name, given) => {
      answer = given;
      const failure = await fraud()
        .check(SUBJECT)
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Error);
      expect(failure).not.toBeInstanceOf(ProviderUnavailableError);
    });

    it('reports 503 as an outage, and silence as a timeout after the wait', async () => {
      answer = { status: 503, body: { error: 'unavailable' } };
      await expect(fraud().check(SUBJECT)).rejects.toEqual(
        unavailable('OUTAGE'),
      );

      answer = 'SILENCE';
      const started = Date.now();
      await expect(fraud(300).check(SUBJECT)).rejects.toEqual(
        unavailable('TIMEOUT'),
      );
      expect(Date.now() - started).toBeGreaterThanOrEqual(290);
    });

    it('reports an answer that starts and never finishes as a timeout, not as an answer', async () => {
      answer = 'STALL';
      const started = Date.now();

      await expect(fraud(300).check(SUBJECT)).rejects.toEqual(
        unavailable('TIMEOUT'),
      );
      expect(Date.now() - started).toBeGreaterThanOrEqual(290);
    });

    it('reports a service that cannot be reached as an outage', async () => {
      const nowhere = new HttpFraudCheck(
        config(2_000, () => 'http://127.0.0.1:9'),
      );

      await expect(nowhere.check(SUBJECT)).rejects.toEqual(
        unavailable('OUTAGE'),
      );
    });

    it('does not follow an answer that sends the request elsewhere', async () => {
      answer = { status: 302, location: `${address}/elsewhere`, body: {} };

      await expect(fraud().check(SUBJECT)).rejects.toBeInstanceOf(Error);
      expect(asked.map((one) => one.url)).toEqual(['/checks']);
    });

    it('asks at the service’s address whether or not it ends in a slash', async () => {
      answer = { status: 200, body: { flagged: false } };
      const slashed = new HttpFraudCheck(config(2_000, () => `${address}/`));

      await slashed.check(SUBJECT);

      expect(asked[0].url).toBe('/checks');
      expect(baseOf('http://x:1//')).toBe('http://x:1');
      expect(baseOf(undefined)).toBe('');
    });
  });

  describe('the customer profile service', () => {
    it('hands on the income, the obligations and the account, and nothing else, labelled simulated', async () => {
      answer = { status: 200, body: PROFILE };

      expect(await profile().getProfile('CUS-0001')).toEqual({
        provider: { provider: 'simulated-customer-profile', mode: 'simulated' },
        customerReference: 'CUS-0001',
        monthlyIncomeCentavos: 7_800_000,
        monthlyObligationsCentavos: 1_200_000,
        account: { accountReference: 'SAV-10004821' },
      });
      expect(asked[0]).toMatchObject({
        method: 'GET',
        url: '/customers/CUS-0001',
      });
    });

    it('hands on a customer with no account as one with none', async () => {
      answer = { status: 200, body: { ...PROFILE, account: null } };

      expect((await profile().getProfile('CUS-0001')).account).toBeNull();
    });

    it.each<[string, Record<string, unknown>]>([
      ['an income of nothing', { monthlyIncomeCentavos: 0 }],
      ['a negative income', { monthlyIncomeCentavos: -1 }],
      [
        'an income with a fraction of a centavo',
        { monthlyIncomeCentavos: 7_800_000.5 },
      ],
      ['an income written as text', { monthlyIncomeCentavos: '7800000' }],
      [
        'an income too large to hold exactly',
        { monthlyIncomeCentavos: 2 ** 53 },
      ],
      ['no income', { monthlyIncomeCentavos: undefined }],
      ['obligations with a fraction', { monthlyObligationsCentavos: 0.5 }],
      ['negative obligations', { monthlyObligationsCentavos: -1 }],
      [
        'another customer than was asked about',
        { customerReference: 'CUS-0002' },
      ],
      ['an account with no reference', { account: {} }],
      [
        'an account whose reference is not printable',
        { account: { accountReference: 'SAV-é' } },
      ],
      ['an account that is text', { account: 'SAV-10004821' }],
    ])('refuses a profile with %s', async (_name, change) => {
      answer = { status: 200, body: { ...PROFILE, ...change } };
      const failure = await profile()
        .getProfile('CUS-0001')
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(Error);
      expect(failure).not.toBeInstanceOf(ProviderUnavailableError);
    });

    it('refuses "no such customer" and something that is not JSON as answers', async () => {
      for (const given of [
        {
          status: 404,
          body: { error: 'There is no customer with this reference.' },
        },
        { status: 200, raw: '<html>' },
      ]) {
        answer = given;
        await expect(profile().getProfile('CUS-0001')).rejects.toBeInstanceOf(
          Error,
        );
      }
    });

    it('reports 503 as an outage, and silence as a timeout', async () => {
      answer = { status: 503, body: {} };
      await expect(profile().getProfile('CUS-0001')).rejects.toEqual(
        unavailable('OUTAGE'),
      );

      answer = 'SILENCE';
      await expect(profile(300).getProfile('CUS-0001')).rejects.toEqual(
        unavailable('TIMEOUT'),
      );
    });

    it('keeps a reference from changing the address it asks at', async () => {
      answer = { status: 200, body: PROFILE };

      await profile()
        .getProfile('CUS-0001/../../control?x=1#y')
        .catch(() => {});

      expect(asked[0].url).toBe(
        '/customers/CUS-0001%2F..%2F..%2Fcontrol%3Fx%3D1%23y',
      );
    });

    /** Spec: statement-request; the port's `analyseStatements`. */
    describe('the analysis of a customer’s statements', () => {
      const ANALYSIS = {
        customerReference: 'CUS-0002',
        accountReference: 'SAV-10007356',
        monthsAsked: 3,
        monthsCovered: 3,
        averageMonthlyIncomeCentavos: 5_480_000,
        months: [
          { month: '2026-09', incomeCentavos: 5_460_000 },
          { month: '2026-10', incomeCentavos: 5_480_000 },
          { month: '2026-11', incomeCentavos: 5_500_000 },
        ],
        provider: { provider: 'someone-else', mode: 'live' },
      };

      it('hands on the account, the months and the average as given, labelled by lending as simulated, and nothing else', async () => {
        answer = { status: 200, body: ANALYSIS };

        expect(await profile().analyseStatements('CUS-0002', 3)).toEqual({
          // Lending's own label: what the service calls itself is not used.
          provider: {
            provider: 'simulated-customer-profile',
            mode: 'simulated',
          },
          customerReference: 'CUS-0002',
          accountReference: 'SAV-10007356',
          monthsAsked: 3,
          monthsCovered: 3,
          averageMonthlyIncomeCentavos: 5_480_000,
        });
        expect(asked[0]).toMatchObject({
          method: 'GET',
          url: '/customers/CUS-0002/statement-analysis?months=3',
        });
      });

      it('hands on fewer months than were asked for, and none, as they are', async () => {
        answer = { status: 200, body: { ...ANALYSIS, monthsCovered: 2 } };
        expect(
          (await profile().analyseStatements('CUS-0002', 3)).monthsCovered,
        ).toBe(2);

        answer = {
          status: 200,
          body: {
            ...ANALYSIS,
            monthsCovered: 0,
            averageMonthlyIncomeCentavos: 0,
          },
        };
        expect(await profile().analyseStatements('CUS-0002', 3)).toMatchObject({
          monthsCovered: 0,
          averageMonthlyIncomeCentavos: 0,
        });
      });

      it.each<[string, Record<string, unknown>]>([
        [
          'another customer than was asked about',
          { customerReference: 'CUS-0001' },
        ],
        ['other months than were asked for', { monthsAsked: 6 }],
        ['more months covered than were asked for', { monthsCovered: 4 }],
        ['a negative number of months covered', { monthsCovered: -1 }],
        ['months covered with a fraction', { monthsCovered: 2.5 }],
        ['months covered written as text', { monthsCovered: '3' }],
        ['no months covered', { monthsCovered: undefined }],
        ['a negative average', { averageMonthlyIncomeCentavos: -1 }],
        [
          'an average with a fraction of a centavo',
          { averageMonthlyIncomeCentavos: 5_480_000.5 },
        ],
        [
          'an average written as text',
          { averageMonthlyIncomeCentavos: '5480000' },
        ],
        [
          'an average too large to hold exactly',
          { averageMonthlyIncomeCentavos: 2 ** 53 },
        ],
        ['no average', { averageMonthlyIncomeCentavos: undefined }],
        [
          'an average of nothing over months that are covered',
          { averageMonthlyIncomeCentavos: 0 },
        ],
        ['an average over no months', { monthsCovered: 0 }],
        ['no account', { accountReference: null }],
        [
          'an account whose reference is not printable',
          { accountReference: 'SAV-é' },
        ],
      ])('refuses an analysis with %s', async (_name, change) => {
        answer = { status: 200, body: { ...ANALYSIS, ...change } };
        const failure = await profile()
          .analyseStatements('CUS-0002', 3)
          .catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(Error);
        expect(failure).not.toBeInstanceOf(ProviderUnavailableError);
      });

      it('refuses "no such customer" and something that is not JSON as answers', async () => {
        for (const given of [
          {
            status: 404,
            body: { error: 'There is no customer with this reference.' },
          },
          {
            status: 400,
            body: { error: 'months must be a whole number from 1 to 12.' },
          },
          { status: 200, raw: '<html>' },
        ]) {
          answer = given;
          await expect(
            profile().analyseStatements('CUS-0002', 3),
          ).rejects.toBeInstanceOf(Error);
        }
      });

      it('reports 503 as an outage, and silence as a timeout', async () => {
        answer = { status: 503, body: {} };
        await expect(
          profile().analyseStatements('CUS-0002', 3),
        ).rejects.toEqual(unavailable('OUTAGE'));

        answer = 'SILENCE';
        await expect(
          profile(300).analyseStatements('CUS-0002', 3),
        ).rejects.toEqual(unavailable('TIMEOUT'));
      });

      it('keeps a reference from changing the address it asks at', async () => {
        answer = { status: 200, body: ANALYSIS };

        await profile()
          .analyseStatements('CUS-0002/../../control?x=1#y', 3)
          .catch(() => {});

        expect(asked[0].url).toBe(
          '/customers/CUS-0002%2F..%2F..%2Fcontrol%3Fx%3D1%23y/statement-analysis?months=3',
        );
      });
    });
  });
});
