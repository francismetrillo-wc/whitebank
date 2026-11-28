import {
  CORE_BANKING_PORT,
  type CoreBankingPort,
  DISBURSEMENT_PORT,
  type DisbursementPort,
  type OpenLoanAccountRequest,
  ProviderUnavailableError,
  type ReleaseFundsRequest,
} from '@whitebank/contracts';
import { DataSource } from 'typeorm';
import {
  callTogether,
  clearLendingData,
  setNextCall,
  signInEveryone,
  type StaffName,
  startApi,
  type TestApi,
  TestClock,
} from './support/api';

/**
 * The simulated core banking and disbursement services, asked through their
 * ports, in process, against a real PostgreSQL: what they open and release,
 * that a repeated key does nothing twice, and what an armed failure does.
 *
 * Spec: openspec/specs/simulated-services/spec.md
 * ("Simulated core banking", "The simulated core refuses what it cannot
 * calculate exactly", "The simulated core is idempotent", "Simulated
 * disbursement", "The simulated disbursement service refuses a release it
 * cannot make", "A simulated service can be made to fail once"). ADR-004 R3
 * and R8.
 */
describe('Simulated core banking and disbursement (real PostgreSQL)', () => {
  const now = new Date('2026-12-01T02:00:00.000Z');
  const clock = new TestClock(now);
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let core: CoreBankingPort;
  let disbursement: DisbursementPort;

  beforeAll(async () => {
    app = await startApi({ clock });
    database = app.get(DataSource);
    tokens = await signInEveryone(app);
    core = app.get<CoreBankingPort>(CORE_BANKING_PORT);
    disbursement = app.get<DisbursementPort>(DISBURSEMENT_PORT);
  });

  beforeEach(async () => {
    clock.set(now);
    await clearLendingData(app);
  });

  afterAll(async () => {
    await clearLendingData(app);
    await app.close();
  });

  const KEY = '11111111-1111-4111-8111-111111111111';
  const OTHER_KEY = '22222222-2222-4222-8222-222222222222';

  const terms = (
    overrides: Partial<OpenLoanAccountRequest> = {},
  ): OpenLoanAccountRequest => ({
    idempotencyKey: KEY,
    applicationReference: 'APP-000001',
    borrower: {
      reference: 'APL-0001',
      fullName: 'Maria Santos',
      dateOfBirth: '1995-03-14',
    },
    principalCentavos: 15_000_000,
    tenorMonths: 24,
    monthlyRateBp: 120,
    openingDate: '2026-12-01',
    ...overrides,
  });
  const release = (
    overrides: Partial<ReleaseFundsRequest> = {},
  ): ReleaseFundsRequest => ({
    idempotencyKey: KEY,
    accountReference: 'LN-000001',
    amountCentavos: 15_000_000,
    ...overrides,
  });

  const count = async (table: string, key?: string): Promise<number> =>
    (
      await database.query<{ count: number }[]>(
        `SELECT count(*)::int AS count FROM ${table}` +
          (key ? ' WHERE idempotency_key = $1' : ''),
        key ? [key] : [],
      )
    )[0].count;
  const accounts = (key?: string) => count('simulated_core_accounts', key);
  const releases = (key?: string) => count('simulated_disbursements', key);

  /**
   * Whether a call has answered by the time its work is done. It waits for
   * the work to show in the database, however long the machine takes, and
   * then a moment more, in which an answer that was coming would arrive.
   */
  const answersOnceDone = async (
    call: Promise<unknown>,
    done: () => Promise<boolean>,
  ): Promise<boolean> => {
    let answered = false;
    void call.then(() => {
      answered = true;
    });
    for (let waited = 0; !(await done()); waited += 10) {
      if (waited > 20_000) throw new Error('The work was never done.');
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
    return answered;
  };

  // ------------------------------------------------------------ the core

  describe('simulated core banking', () => {
    it('opens an account and returns its schedule, labelled as simulated', async () => {
      const account = await core.openLoanAccount(terms());

      expect(account).toMatchObject({
        provider: { provider: 'simulated-core-banking', mode: 'simulated' },
        principalCentavos: 15_000_000,
        tenorMonths: 24,
        monthlyRateBp: 120,
        interestCentavos: 4_320_000,
        totalRepayableCentavos: 19_320_000,
        openedOn: '2026-12-01',
      });
      expect(account.accountReference).toMatch(/^LN-\d{6}$/);
      expect(account.schedule).toHaveLength(24);
      expect(account.schedule[0]).toEqual({
        number: 1,
        dueDate: '2027-01-01',
        principalCentavos: 625_000,
        interestCentavos: 180_000,
        amountCentavos: 805_000,
      });
      expect(
        account.schedule.every((each) => each.amountCentavos === 805_000),
      ).toBe(true);
      expect(await accounts(KEY)).toBe(1);
    });

    it('opens a different account for a different key, each with a reference of LN- and six digits', async () => {
      const first = await core.openLoanAccount(terms());
      const second = await core.openLoanAccount(
        terms({ idempotencyKey: OTHER_KEY }),
      );

      expect(first.accountReference).toBe('LN-000001');
      expect(second.accountReference).toBe('LN-000002');
      expect(await accounts()).toBe(2);
    });

    it('keeps what it opened in a table of its own, with the tenant identifier', async () => {
      await core.openLoanAccount(terms());

      expect(
        await database.query(
          `SELECT tenant_id, application_reference, borrower_reference, principal_centavos
           FROM simulated_core_accounts`,
        ),
      ).toEqual([
        {
          tenant_id: 'whitebank',
          application_reference: 'APP-000001',
          borrower_reference: 'APL-0001',
          principal_centavos: '15000000',
        },
      ]);
    });

    it.each<[string, Partial<OpenLoanAccountRequest>]>([
      ['a tenor of zero', { tenorMonths: 0 }],
      ['a principal of zero', { principalCentavos: 0 }],
      ['a principal of 1000.5 centavos', { principalCentavos: 1000.5 }],
      ['a rate of -1', { monthlyRateBp: -1 }],
      ['a rate of 1.5', { monthlyRateBp: 1.5 }],
      ['a tenor of 601 months', { tenorMonths: 601 }],
      ['the opening date 2027-02-30', { openingDate: '2027-02-30' }],
      ['the opening date 1 December 2026', { openingDate: '1 December 2026' }],
      ['the opening date 2200-01-01', { openingDate: '2200-01-01' }],
      [
        'terms whose interest cannot be calculated exactly',
        { principalCentavos: 9_007_199_254_740_991, tenorMonths: 2 },
      ],
      [
        'terms whose total to repay cannot be held exactly',
        {
          principalCentavos: 9_007_199_254_740_991,
          tenorMonths: 1,
          monthlyRateBp: 1,
        },
      ],
      [
        'a principal that cannot be held exactly, at a rate of zero',
        {
          principalCentavos: 100_000_000_000_000_000_000,
          tenorMonths: 12,
          monthlyRateBp: 0,
        },
      ],
      ['no idempotency key', { idempotencyKey: '' }],
    ])('refuses %s, and opens no account', async (_label, refused) => {
      await expect(core.openLoanAccount(terms(refused))).rejects.toThrow(
        RangeError,
      );

      expect(await accounts()).toBe(0);
    });
  });

  describe('the simulated core is idempotent', () => {
    it('returns the same account for the same key, and holds one', async () => {
      const first = await core.openLoanAccount(terms());
      const again = await core.openLoanAccount(terms());

      expect(again).toEqual(first);
      expect(await accounts(KEY)).toBe(1);
      expect(await accounts()).toBe(1);
    });

    it('opens one account when four requests with one key arrive together, and none fails', async () => {
      const answers = await callTogether(
        app,
        'simulated_core_accounts',
        Array.from({ length: 4 }, () => () => core.openLoanAccount(terms())),
      );

      expect(new Set(answers.map((each) => each.accountReference)).size).toBe(
        1,
      );
      expect(answers.every((each) => each.schedule.length === 24)).toBe(true);
      expect(await accounts(KEY)).toBe(1);
    });

    it('returns the account as first opened when the same key comes with a later opening date', async () => {
      await core.openLoanAccount(terms({ openingDate: '2026-12-01' }));

      const later = await core.openLoanAccount(
        terms({ openingDate: '2026-12-02' }),
      );

      expect(later.openedOn).toBe('2026-12-01');
      expect(later.schedule[0].dueDate).toBe('2027-01-01');
      expect(await accounts(KEY)).toBe(1);
    });

    it('returns the account as first opened when the same key comes with other terms', async () => {
      const first = await core.openLoanAccount(terms());

      const other = await core.openLoanAccount(
        terms({ principalCentavos: 20_000_000, tenorMonths: 36 }),
      );

      expect(other).toEqual(first);
      expect(other.principalCentavos).toBe(15_000_000);
      expect(await accounts(KEY)).toBe(1);
    });
  });

  // ------------------------------------------------------- the disbursement

  describe('simulated disbursement', () => {
    it('releases the funds once per key: the second answer, a day later, is the first release', async () => {
      const first = await disbursement.release(release());
      clock.set(new Date('2026-12-02T02:00:00.000Z'));
      const again = await disbursement.release(release());

      expect(first).toEqual({
        provider: { provider: 'simulated-disbursement', mode: 'simulated' },
        disbursementReference: 'DSB-000001',
        accountReference: 'LN-000001',
        amountCentavos: 15_000_000,
        releasedAt: now.toISOString(),
      });
      expect(again).toEqual(first);
      expect(await releases(KEY)).toBe(1);
      expect(await releases()).toBe(1);
    });

    it('gives each key its own reference, of DSB- and six digits', async () => {
      const first = await disbursement.release(release());
      const second = await disbursement.release(
        release({ idempotencyKey: OTHER_KEY }),
      );

      expect([
        first.disbursementReference,
        second.disbursementReference,
      ]).toEqual(['DSB-000001', 'DSB-000002']);
    });

    it('releases the funds once when four requests with one key arrive together, and none fails', async () => {
      const answers = await callTogether(
        app,
        'simulated_disbursements',
        Array.from({ length: 4 }, () => () => disbursement.release(release())),
      );

      expect(
        new Set(answers.map((each) => each.disbursementReference)).size,
      ).toBe(1);
      expect(await releases(KEY)).toBe(1);
    });

    it.each<[string, Partial<ReleaseFundsRequest>]>([
      ['an amount of zero', { amountCentavos: 0 }],
      ['an amount of 1000.5 centavos', { amountCentavos: 1000.5 }],
      [
        'an amount that cannot be held exactly',
        { amountCentavos: 100_000_000_000_000_000_000 },
      ],
      ['an amount for no account', { accountReference: '' }],
      ['no idempotency key', { idempotencyKey: '' }],
    ])('refuses %s, and releases nothing', async (_label, refused) => {
      await expect(disbursement.release(release(refused))).rejects.toThrow(
        RangeError,
      );

      expect(await releases()).toBe(0);
    });
  });

  // ------------------------------------------------------ the failure switch

  describe('an armed failure', () => {
    it('core banking: an outage opens nothing, and a timeout opens the account and gives no answer', async () => {
      await setNextCall(app, tokens.marco, 'CORE_BANKING', 'OUTAGE');
      await expect(core.openLoanAccount(terms())).rejects.toThrow(
        ProviderUnavailableError,
      );
      expect(await accounts(KEY)).toBe(0);

      await setNextCall(app, tokens.marco, 'CORE_BANKING', 'TIMEOUT');
      const answered = await answersOnceDone(
        core.openLoanAccount(terms({ idempotencyKey: OTHER_KEY })),
        async () => (await accounts(OTHER_KEY)) === 1,
      );
      // The account is open, and no answer came.
      expect(answered).toBe(false);
      expect(await accounts(OTHER_KEY)).toBe(1);
    });

    it('disbursement: an outage releases nothing, and a timeout releases the funds and gives no answer', async () => {
      await setNextCall(app, tokens.ella, 'DISBURSEMENT', 'OUTAGE');
      await expect(disbursement.release(release())).rejects.toThrow(
        ProviderUnavailableError,
      );
      expect(await releases(KEY)).toBe(0);

      await setNextCall(app, tokens.ella, 'DISBURSEMENT', 'TIMEOUT');
      const answered = await answersOnceDone(
        disbursement.release(release({ idempotencyKey: OTHER_KEY })),
        async () => (await releases(OTHER_KEY)) === 1,
      );
      expect(answered).toBe(false);
      expect(await releases(OTHER_KEY)).toBe(1);
    });

    it('is used up by one call: the call after an outage is answered', async () => {
      await setNextCall(app, tokens.paolo, 'CORE_BANKING', 'OUTAGE');
      await expect(core.openLoanAccount(terms())).rejects.toThrow(
        ProviderUnavailableError,
      );

      const account = await core.openLoanAccount(terms());

      expect(account.accountReference).toBe('LN-000001');
    });

    it('at core banking is used up by a call for a key already used: that call fails although the account exists, and the next returns it', async () => {
      const opened = await core.openLoanAccount(terms());
      await setNextCall(app, tokens.rina, 'CORE_BANKING', 'OUTAGE');

      await expect(core.openLoanAccount(terms())).rejects.toThrow(
        ProviderUnavailableError,
      );
      const again = await core.openLoanAccount(terms());

      expect(again).toEqual(opened);
      expect(await accounts(KEY)).toBe(1);
    });

    it('at one service leaves the other alone', async () => {
      await setNextCall(app, tokens.paolo, 'DISBURSEMENT', 'OUTAGE');

      const account = await core.openLoanAccount(terms());

      expect(account.accountReference).toBe('LN-000001');
      await expect(disbursement.release(release())).rejects.toThrow(
        ProviderUnavailableError,
      );
    });
  });
});
