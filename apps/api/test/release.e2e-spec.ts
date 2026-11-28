import {
  CORE_BANKING_PORT,
  DISBURSEMENT_PORT,
  type DisbursementPort,
  type DisbursementReceipt,
  type Envelope,
} from '@whitebank/contracts';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type { ApplicationView } from '../src/applications/application.types';
import type { BorrowerApplicationView } from '../src/channel/borrower-view';
import {
  bearer,
  clearLendingData,
  createApplication,
  readApplication,
  seededApplicants,
  setNextCall,
  signInEveryone,
  type StaffName,
  startApi,
  submitApplication,
  type TestApi,
  TestClock,
  withShortWait,
} from './support/api';
import {
  CoreThatChangesItsAnswer,
  DisbursementThatChangesItsAnswer,
  simulatedCore,
  simulatedDisbursement,
} from './support/booking';
import {
  asChannel,
  joelFromApp,
  listForCustomer,
  mariaFromApp,
  sendFromApp,
  startEditionTwo,
  stopEditionTwo,
} from './support/edition-two';
import {
  type OutsideServices,
  startOutsideServices,
} from './support/outside-services';

/**
 * Edition 2.0: the funds of a booked loan reach the borrower's account.
 * The booking carries the receiving account of the signed offer, the
 * simulated disbursement service credits it at the customer profile
 * service once, whatever is retried, and lending stores nothing that does
 * not agree with what the borrower signed. HTTP, real PostgreSQL, and the
 * three outside services each running as a process of its own.
 *
 * Specs: openspec/changes/add-borrower-journey/specs/booking ("The funds
 * are released to the account the offer names" and the three after it),
 * simulated-services ("The simulated disbursement service credits the
 * receiving account"), case-history ("A release names the account in
 * edition 2.0") and borrower-offer ("What the app is told about an offer
 * and a loan").
 */
interface Profile {
  account: {
    accountReference: string;
    balanceCentavos: number;
    transactions: {
      reference: string;
      description: string;
      amountCentavos: number;
      balanceAfterCentavos: number;
    }[];
  };
}
interface ProfileState {
  credits: {
    key: string;
    accountReference: string;
    transaction: { description: string; amountCentavos: number };
  }[];
}

describe('Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services)', () => {
  const now = new Date('2026-12-01T02:00:00.000Z');
  const clock = new TestClock(now);
  const MARIAS_ACCOUNT = 'SAV-10004821';
  const JOELS_ACCOUNT = 'SAV-10007356';
  let outside: OutsideServices;
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let keys = 0;

  const http = (target: TestApi = app) => request(target.getHttpServer());
  const act = (
    id: string,
    route: string,
    who: StaffName,
    target: TestApi = app,
  ) =>
    http(target)
      .post(`/api/applications/${id}/${route}`)
      .set(bearer(tokens[who]));
  const open = (id: string, who: StaffName = 'marco', target: TestApi = app) =>
    readApplication(target, tokens[who], id);

  /** Maria Santos's application from the app, signed: ready for booking. */
  const mariaReady = async (
    target: TestApi = app,
  ): Promise<BorrowerApplicationView> => {
    keys += 1;
    const offered = (
      await sendFromApp(target, `key-release-${keys}`, mariaFromApp()).expect(
        201,
      )
    ).body as BorrowerApplicationView;
    await outside.eSignature.post<Envelope>(
      `/envelopes/${offered.offer!.agreement.envelopeReference}/signature`,
      { signerReference: 'CUS-0001' },
    );
    return (
      await http(target)
        .post(`/api/channel/applications/${offered.id}/offer/acceptance`)
        .set(asChannel)
        .expect(200)
    ).body as BorrowerApplicationView;
  };
  /** ...and submitted for booking by Marco Bautista. */
  const mariaPending = async (
    target: TestApi = app,
  ): Promise<ApplicationView> => {
    const ready = await mariaReady(target);
    return (await act(ready.id, 'booking', 'marco', target).expect(200))
      .body as ApplicationView;
  };
  const check = (id: string, target: TestApi = app) =>
    act(id, 'booking/check', 'ella', target);
  const retry = (id: string, target: TestApi = app) =>
    act(id, 'booking/retry', 'marco', target);

  /** What the customer profile service itself holds, asked directly. */
  const profileOf = (customer = 'CUS-0001') =>
    outside.customerProfile.get<Profile>(`/customers/${customer}`);
  const balanceOf = async (customer = 'CUS-0001') =>
    (await profileOf(customer)).account.balanceCentavos;
  /** The credits the customer profile service made under one key. */
  const creditsFor = (key: string) =>
    outside.customerProfile
      .readState<ProfileState>()!
      .credits.filter((credit) => credit.key === key);
  const count = async (table: string) =>
    (
      await database.query<{ count: number }[]>(
        `SELECT count(*)::int AS count FROM ${table}`,
      )
    )[0].count;
  const stored = async () => ({
    accounts: await count('loan_accounts'),
    instalments: await count('repayment_instalments'),
    disbursements: await count('disbursements'),
  });
  const NOTHING_STORED = { accounts: 0, instalments: 0, disbursements: 0 };

  /** An edition 2.0 API with a port answered by a stand-in. */
  const withPorts = async (
    ports: {
      core?: CoreThatChangesItsAnswer;
      disbursement?: DisbursementThatChangesItsAnswer;
    },
    run: (broken: TestApi) => Promise<void>,
  ) => {
    const broken = await startEditionTwo({
      clock,
      env: outside.env,
      overrides: [
        ...(ports.core
          ? [{ provide: CORE_BANKING_PORT, useValue: ports.core }]
          : []),
        ...(ports.disbursement
          ? [{ provide: DISBURSEMENT_PORT, useValue: ports.disbursement }]
          : []),
      ],
    });
    if (ports.core) ports.core.real = simulatedCore(broken);
    if (ports.disbursement) {
      ports.disbursement.real = simulatedDisbursement(broken);
    }
    try {
      await run(broken);
    } finally {
      await broken.close();
    }
  };

  beforeAll(async () => {
    outside = await startOutsideServices();
    app = await startEditionTwo({ clock, env: outside.env });
    database = app.get(DataSource);
    tokens = await signInEveryone(app);
  });

  beforeEach(async () => {
    await clearLendingData(app);
    await outside.answerNormally();
  });

  afterAll(async () => {
    await stopEditionTwo(app);
    await outside.stop();
  });

  // --------------------------------------------------- to the offer's account

  describe('the funds are released to the account the offer names', () => {
    // The first test of the file: the customer profile service is as it
    // first starts, so the balances are the seeded ones, to the centavo.
    it('Maria Santos’s funds reach her account: ₱42,350.75 becomes ₱192,350.75, once', async () => {
      expect(await balanceOf()).toBe(4_235_075);
      const pending = await mariaPending();
      expect(pending.booking).toMatchObject({
        amountCentavos: 15_000_000,
        receivingAccountReference: MARIAS_ACCOUNT,
      });
      // Nothing moves until the booking is checked.
      expect(await balanceOf()).toBe(4_235_075);

      const booked = (await check(pending.id).expect(200))
        .body as ApplicationView;

      expect(booked.status).toBe('BOOKED');
      expect(booked.disbursement).toMatchObject({
        amountCentavos: 15_000_000,
        receivingAccountReference: MARIAS_ACCOUNT,
        provider: { provider: 'simulated-disbursement', mode: 'simulated' },
      });
      const profile = await profileOf();
      expect(profile.account.balanceCentavos).toBe(19_235_075);
      expect(profile.account.transactions[0]).toMatchObject({
        description: 'Loan proceeds',
        amountCentavos: 15_000_000,
        balanceAfterCentavos: 19_235_075,
      });
      expect(creditsFor(booked.booking!.idempotencyKey)).toHaveLength(1);
      // Joel Reyes's account is not touched.
      expect(await balanceOf('CUS-0002')).toBe(812_040);
    });

    it('the booking, the stored release and the simulated service’s own record each name the account', async () => {
      const pending = await mariaPending();
      await check(pending.id).expect(200);

      const [booking] = await database.query<Record<string, unknown>[]>(
        'SELECT receiving_account_reference FROM bookings WHERE application_id = $1',
        [pending.id],
      );
      const [release] = await database.query<Record<string, unknown>[]>(
        'SELECT receiving_account_reference FROM disbursements WHERE application_id = $1',
        [pending.id],
      );
      const [atTheService] = await database.query<Record<string, unknown>[]>(
        'SELECT receiving_account_reference FROM simulated_disbursements',
      );
      expect([booking, release, atTheService]).toEqual([
        { receiving_account_reference: MARIAS_ACCOUNT },
        { receiving_account_reference: MARIAS_ACCOUNT },
        { receiving_account_reference: MARIAS_ACCOUNT },
      ]);
    });

    it('the entry for the loan booked names the account by its last four characters', async () => {
      const pending = await mariaPending();

      const booked = (await check(pending.id).expect(200))
        .body as ApplicationView;

      const entry = booked.history.find((one) => one.action === 'LOAN_BOOKED');
      expect(entry).toMatchObject({
        actor: { name: 'System' },
        simulated: true,
        summary: `Booked: loan account ${booked.loanAccount!.accountReference}, 24 instalments, ₱193,200.00 to repay. Disbursed ₱150,000.00 to the account ending 4821.`,
      });
      expect(booked.loanAccount!.accountReference).toBe('LN-000001');
    });

    it.each([
      [
        'another receiving account',
        { receivingAccountReference: JOELS_ACCOUNT },
      ],
      ['no receiving account', { receivingAccountReference: undefined }],
    ])(
      'a release that names %s is not stored: the booking fails, saying the answer did not agree',
      async (_what, change) => {
        const disbursement = new DisbursementThatChangesItsAnswer(
          (receipt): DisbursementReceipt => ({ ...receipt, ...change }),
        );

        await withPorts({ disbursement }, async (broken) => {
          const pending = await mariaPending(broken);

          const failed = (await check(pending.id, broken).expect(200))
            .body as ApplicationView;

          expect(failed.status).toBe('BOOKING_FAILED');
          expect(failed.booking!.lastFailure).toMatchObject({
            service: 'DISBURSEMENT',
            kind: 'DISAGREED',
          });
          expect(failed.history.at(-1)!.summary).toContain(
            'the answer from the disbursement service did not agree with the booking',
          );
          expect(failed.loanAccount).toBeNull();
          expect(failed.disbursement).toBeNull();
          expect(await stored()).toEqual(NOTHING_STORED);
        });
      },
    );

    it('in edition 1.0 a booking, a release and a disbursement carry no receiving account, and no account is credited', async () => {
      const before = await balanceOf();
      const one = await startApi({ clock, env: outside.env });
      try {
        const applicants = await seededApplicants(one, tokens.paolo);
        const draft = await createApplication(one, tokens.paolo, {
          applicantId: applicants['Maria Santos'].id,
          productCode: 'PL',
          requestedAmountCentavos: 15_000_000,
          requestedTenorMonths: 24,
          declaredMonthlyIncomeCentavos: 7_800_000,
          monthlyObligationsCentavos: 1_200_000,
          consentCreditBureau: true,
          consentDataProcessing: true,
          consentTerms: true,
        });
        await submitApplication(one, tokens.paolo, draft.id);
        await act(draft.id, 'booking', 'marco', one).expect(200);

        const booked = (await check(draft.id, one).expect(200))
          .body as ApplicationView;

        expect(booked.status).toBe('BOOKED');
        expect(booked.booking).not.toHaveProperty('receivingAccountReference');
        expect(booked.disbursement).not.toHaveProperty(
          'receivingAccountReference',
        );
        expect(
          await database.query(
            `SELECT b.receiving_account_reference AS booking,
                    d.receiving_account_reference AS release,
                    s.receiving_account_reference AS service
             FROM bookings b
             JOIN disbursements d ON d.application_id = b.application_id
             JOIN simulated_disbursements s
               ON s.idempotency_key = b.idempotency_key::text
             WHERE b.application_id = $1`,
            [draft.id],
          ),
        ).toEqual([{ booking: null, release: null, service: null }]);
        expect(booked.history.at(-1)!.summary).toMatch(
          /Disbursed ₱150,000\.00\.$/,
        );
        expect(await balanceOf()).toBe(before);
      } finally {
        await one.close();
      }
    });
  });

  describe('a booking that names no receiving account', () => {
    it('made outside edition 2.0, is not completed in edition 2.0: no service is asked, and nothing is stored or credited', async () => {
      const before = await balanceOf();
      // The only way to such a booking: an edition 1.0 API on this database.
      const one = await startApi({ clock, env: outside.env });
      let id = '';
      try {
        const applicants = await seededApplicants(one, tokens.paolo);
        const draft = await createApplication(one, tokens.paolo, {
          applicantId: applicants['Maria Santos'].id,
          productCode: 'PL',
          requestedAmountCentavos: 15_000_000,
          requestedTenorMonths: 24,
          declaredMonthlyIncomeCentavos: 7_800_000,
          monthlyObligationsCentavos: 1_200_000,
          consentCreditBureau: true,
          consentDataProcessing: true,
          consentTerms: true,
        });
        await submitApplication(one, tokens.paolo, draft.id);
        await act(draft.id, 'booking', 'marco', one).expect(200);
        id = draft.id;
      } finally {
        await one.close();
      }

      // A loan with no funds sent to the borrower is not something edition
      // 2.0 books: the attempt stops before any service is asked.
      await check(id).expect(500);

      expect((await open(id)).status).toBe('BOOKING_PENDING_CHECK');
      expect(await stored()).toEqual(NOTHING_STORED);
      expect(await count('simulated_core_accounts')).toBe(0);
      expect(await count('simulated_disbursements')).toBe(0);
      expect(await balanceOf()).toBe(before);
    });
  });

  // ------------------------------------------------ the account cannot change

  describe('a booking keeps its receiving account', () => {
    it('the database refuses a change to it, and its clearing', async () => {
      const pending = await mariaPending();
      const change = (to: string | null) =>
        database.query(
          'UPDATE bookings SET receiving_account_reference = $1 WHERE application_id = $2',
          [to, pending.id],
        );

      await expect(change(JOELS_ACCOUNT)).rejects.toThrow(
        /the receiving account of a booking cannot be changed/,
      );
      await expect(change(null)).rejects.toThrow(
        /the receiving account of a booking cannot be changed/,
      );
      expect((await open(pending.id)).booking).toMatchObject({
        receivingAccountReference: MARIAS_ACCOUNT,
      });
    });
  });

  // -------------------------------------------- what the borrower signed for

  describe('the loan booked costs what the borrower signed', () => {
    it('the booked total is the quoted total', async () => {
      const pending = await mariaPending();
      expect(pending.offer!.cost.totalRepayableCentavos).toBe(19_320_000);

      const booked = (await check(pending.id).expect(200))
        .body as ApplicationView;

      expect(booked.loanAccount!.totalRepayableCentavos).toBe(19_320_000);
    });

    it('an account that adds up by itself to more is not stored, no funds are asked for, and no account is credited', async () => {
      const before = await balanceOf();
      // One peso more of interest, carried through the total and the last
      // instalment, so that the account is consistent with itself.
      const core = new CoreThatChangesItsAnswer((account) => ({
        ...account,
        interestCentavos: account.interestCentavos + 100,
        totalRepayableCentavos: account.totalRepayableCentavos + 100,
        schedule: account.schedule.map((instalment) =>
          instalment.number === account.schedule.length
            ? {
                ...instalment,
                interestCentavos: instalment.interestCentavos + 100,
                amountCentavos: instalment.amountCentavos + 100,
              }
            : instalment,
        ),
      }));

      await withPorts({ core }, async (broken) => {
        const pending = await mariaPending(broken);

        const failed = (await check(pending.id, broken).expect(200))
          .body as ApplicationView;

        expect(failed.status).toBe('BOOKING_FAILED');
        expect(failed.booking!.lastFailure).toMatchObject({
          service: 'CORE_BANKING',
          kind: 'DISAGREED',
        });
        expect(failed.history.at(-1)!.summary).toContain(
          'the answer from core banking did not agree with the booking, so no funds were requested',
        );
        expect(await stored()).toEqual(NOTHING_STORED);
        expect(await count('simulated_disbursements')).toBe(0);
        expect(await balanceOf()).toBe(before);
      });
    });
  });

  // ---------------------------------------------------------- credited once

  describe('a retried release credits the account once', () => {
    it('the customer profile service unavailable at the credit: the booking fails at the disbursement service, and nothing is credited; the retry credits once', async () => {
      const before = await balanceOf();
      const pending = await mariaPending();
      await outside.customerProfile.setNextCall('OUTAGE');

      const failed = (await check(pending.id).expect(200))
        .body as ApplicationView;

      expect(failed.status).toBe('BOOKING_FAILED');
      expect(failed.booking!.lastFailure).toMatchObject({
        service: 'DISBURSEMENT',
        kind: 'NO_ANSWER',
      });
      expect(await balanceOf()).toBe(before);
      expect(await count('simulated_disbursements')).toBe(0);

      const booked = (await retry(pending.id).expect(200))
        .body as ApplicationView;

      expect(booked.status).toBe('BOOKED');
      expect(await balanceOf()).toBe(before + 15_000_000);
      const credits = creditsFor(booked.booking!.idempotencyKey);
      expect(credits).toHaveLength(1);
      expect(credits[0].transaction).toMatchObject({
        description: 'Loan proceeds',
        amountCentavos: 15_000_000,
      });
    });

    it('the credit was made and its answer lost: the booking fails with the account already credited, and the retry credits nothing more', async () => {
      const before = await balanceOf();
      const pending = await mariaPending();
      // A timeout does the work and gives no answer (ADR-005 R7).
      await outside.customerProfile.setNextCall('TIMEOUT');

      const failed = (
        await withShortWait(app, () => check(pending.id).expect(200))
      ).body as ApplicationView;

      expect(failed.status).toBe('BOOKING_FAILED');
      expect(failed.booking!.lastFailure).toMatchObject({
        service: 'DISBURSEMENT',
        kind: 'NO_ANSWER',
      });
      expect(await balanceOf()).toBe(before + 15_000_000);
      expect(await stored()).toEqual(NOTHING_STORED);

      const booked = (await retry(pending.id).expect(200))
        .body as ApplicationView;

      expect(booked.status).toBe('BOOKED');
      expect(await balanceOf()).toBe(before + 15_000_000);
      expect(creditsFor(booked.booking!.idempotencyKey)).toHaveLength(1);
    });

    it('the disbursement service timed out after releasing: one disbursement in the end, and the balance rose once', async () => {
      const before = await balanceOf();
      const pending = await mariaPending();
      await setNextCall(app, tokens.marco, 'DISBURSEMENT', 'TIMEOUT');

      const failed = (
        await withShortWait(app, () => check(pending.id).expect(200))
      ).body as ApplicationView;
      expect(failed.status).toBe('BOOKING_FAILED');
      // The release was made, and its answer lost.
      expect(await balanceOf()).toBe(before + 15_000_000);
      expect(await count('simulated_disbursements')).toBe(1);

      const booked = (await retry(pending.id).expect(200))
        .body as ApplicationView;

      expect(booked.status).toBe('BOOKED');
      expect(await stored()).toMatchObject({ disbursements: 1 });
      expect(await count('simulated_disbursements')).toBe(1);
      expect(await balanceOf()).toBe(before + 15_000_000);
      expect(creditsFor(booked.booking!.idempotencyKey)).toHaveLength(1);
    });

    it('two checks at the same moment credit once', async () => {
      const before = await balanceOf();
      const pending = await mariaPending();

      const answers = await Promise.all([check(pending.id), check(pending.id)]);

      expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409]);
      expect((await open(pending.id)).status).toBe('BOOKED');
      expect(await balanceOf()).toBe(before + 15_000_000);
    });
  });

  // ----------------------------------- the simulated disbursement service

  describe('the simulated disbursement service credits the receiving account (through its port)', () => {
    const port = () => app.get<DisbursementPort>(DISBURSEMENT_PORT);
    const asked = (
      idempotencyKey: string,
      receivingAccountReference?: string,
    ) => ({
      idempotencyKey,
      accountReference: 'LN-000001',
      amountCentavos: 15_000_000,
      ...(receivingAccountReference ? { receivingAccountReference } : {}),
    });
    const releasesFor = async (key: string) =>
      (
        await database.query<{ count: number }[]>(
          'SELECT count(*)::int AS count FROM simulated_disbursements WHERE idempotency_key = $1',
          [key],
        )
      )[0].count;
    // The customer profile service keeps what it credited for as long as
    // this file runs, so each test has keys of its own.
    let run = 0;
    const key = (name: string) => `port-${run}-${name}`;
    beforeEach(() => {
      run += 1;
    });

    it('a release credits the account, as "Loan proceeds", and the receipt names both accounts', async () => {
      const before = await balanceOf();

      const receipt = await port().release(asked(key('k1'), MARIAS_ACCOUNT));

      expect(receipt).toMatchObject({
        provider: { provider: 'simulated-disbursement', mode: 'simulated' },
        accountReference: 'LN-000001',
        receivingAccountReference: MARIAS_ACCOUNT,
        amountCentavos: 15_000_000,
      });
      const profile = await profileOf();
      expect(profile.account.balanceCentavos).toBe(before + 15_000_000);
      expect(profile.account.transactions[0]).toMatchObject({
        description: 'Loan proceeds',
        amountCentavos: 15_000_000,
      });
    });

    it('the same key credits once: again, and twice more together, each returns the first release', async () => {
      const first = await port().release(asked(key('k1'), MARIAS_ACCOUNT));
      const after = await balanceOf();

      const again = await port().release(asked(key('k1'), MARIAS_ACCOUNT));
      const together = await Promise.all([
        port().release(asked(key('k1'), MARIAS_ACCOUNT)),
        port().release(asked(key('k1'), MARIAS_ACCOUNT)),
      ]);

      expect([again, ...together]).toEqual([first, first, first]);
      expect(await balanceOf()).toBe(after);
      expect(creditsFor(key('k1'))).toHaveLength(1);
      expect(await releasesFor(key('k1'))).toBe(1);
    });

    it('no answer to the credit makes the service unavailable: no release is recorded, and the balance is unchanged', async () => {
      const before = await balanceOf();
      await outside.customerProfile.setNextCall('OUTAGE');

      await expect(
        port().release(asked(key('k2'), MARIAS_ACCOUNT)),
      ).rejects.toMatchObject({
        name: 'ProviderUnavailableError',
        provider: 'simulated-disbursement',
        reason: 'OUTAGE',
      });

      expect(await releasesFor(key('k2'))).toBe(0);
      expect(await balanceOf()).toBe(before);
    });

    it('a release to a receiving account that does not exist, or that is not a reference, is refused and not recorded', async () => {
      await expect(
        port().release(asked(key('k3'), 'SAV-99999999')),
      ).rejects.toMatchObject({
        name: 'ReleaseRefusedError',
        message: 'There is no receiving account with this reference.',
      });
      await expect(
        port().release(asked(key('k3'), 'SAV-1\n0004821')),
      ).rejects.toMatchObject({ name: 'ReleaseRefusedError' });

      expect(await releasesFor(key('k3'))).toBe(0);
    });

    it('a release without a receiving account credits nothing and calls no other service', async () => {
      const before = await balanceOf();
      // Were the customer profile service called, this would be used up.
      await outside.customerProfile.setNextCall('OUTAGE');

      const receipt = await port().release(asked(key('k4')));

      expect(receipt).not.toHaveProperty('receivingAccountReference');
      expect(await releasesFor(key('k4'))).toBe(1);
      expect(
        await outside.customerProfile.get<{ nextCall: string }>('/control'),
      ).toMatchObject({ nextCall: 'OUTAGE' });
      await outside.customerProfile.setNextCall('OK');
      expect(await balanceOf()).toBe(before);
    });

    it('an armed timeout credits, records the release, and does not answer', async () => {
      const before = await balanceOf();
      await setNextCall(app, tokens.marco, 'DISBURSEMENT', 'TIMEOUT');

      const answered = await Promise.race([
        port()
          .release(asked(key('k5'), MARIAS_ACCOUNT))
          .then(() => 'answered'),
        new Promise<string>((resolve) =>
          setTimeout(() => resolve('no answer'), 1_500),
        ),
      ]);

      expect(answered).toBe('no answer');
      expect(await balanceOf()).toBe(before + 15_000_000);
      expect(await releasesFor(key('k5'))).toBe(1);
    });
  });

  // ------------------------------------------------- what the app is told

  describe('what the app is told about a loan', () => {
    it('the loan in the borrower’s view: the account, the first due date, the instalment, the total and the release, each naming its provider', async () => {
      const pending = await mariaPending();
      const booked = (await check(pending.id).expect(200))
        .body as ApplicationView;

      const [view] = await listForCustomer(app, 'CUS-0001');

      expect(view.borrowerStatus).toBe('RELEASED');
      expect(view.loan).toEqual({
        accountReference: expect.stringMatching(/^LN-\d{6}$/) as string,
        provider: { provider: 'simulated-core-banking', mode: 'simulated' },
        principalCentavos: 15_000_000,
        instalments: 24,
        firstDueDate: '2027-01-01',
        regularInstalmentCentavos: 805_000,
        lastInstalmentCentavos: 805_000,
        totalRepayableCentavos: 19_320_000,
        release: {
          amountCentavos: 15_000_000,
          receivingAccountReference: MARIAS_ACCOUNT,
          releasedAt: booked.disbursement!.releasedAt,
          provider: { provider: 'simulated-disbursement', mode: 'simulated' },
        },
      });
      expect(view.loan!.accountReference).toBe(
        booked.loanAccount!.accountReference,
      );
    });

    it('no loan in the view before one is booked: received, offered, signed and awaiting its check', async () => {
      keys += 1;
      const referred = (
        await sendFromApp(app, `key-release-${keys}`, joelFromApp()).expect(201)
      ).body as BorrowerApplicationView;
      expect(referred).toMatchObject({
        borrowerStatus: 'RECEIVED',
        loan: null,
      });

      const ready = await mariaReady();
      expect(ready).toMatchObject({ borrowerStatus: 'SIGNED', loan: null });
      await act(ready.id, 'booking', 'marco').expect(200);

      const [marias] = await listForCustomer(app, 'CUS-0001');
      expect(marias).toMatchObject({ borrowerStatus: 'SIGNED', loan: null });
    });
  });
});
