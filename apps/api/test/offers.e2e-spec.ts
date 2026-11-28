import {
  CORE_BANKING_PORT,
  type CoreBankingPort,
  type Envelope,
  ESIGNATURE_PORT,
  type ESignaturePort,
  LOAN_QUOTE_PORT,
  type LoanQuote,
  type LoanQuotePort,
} from '@whitebank/contracts';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationView,
} from '../src/applications/application.types';
import type { BorrowerApplicationView } from '../src/channel/borrower-view';
import type { ProblemDetails } from '../src/common/problem-details';
import {
  bearer,
  clearLendingData,
  createApplication,
  readApplication,
  seededApplicants,
  sendTogether,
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
  startOutside,
  startOutsideServices,
} from './support/outside-services';

/**
 * Edition 2.0: the offer made to the borrower, its acceptance and
 * signature, the documents, the pre-booking checklist, and a booking that
 * starts from it. HTTP, real PostgreSQL, and the customer profile service,
 * the fraud check and the e-signature service each running as a process of
 * its own.
 *
 * Specs: openspec/changes/add-borrower-journey/specs/borrower-offer,
 * booking, case-history and simulated-services ("The simulated core quotes
 * a loan").
 */
describe('Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services)', () => {
  const now = new Date('2026-12-01T02:00:00.000Z');
  let outside: OutsideServices;
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let applicants: Record<string, ApplicantView>;
  let keys = 0;

  const http = (target: TestApi = app) => request(target.getHttpServer());
  const problem = (response: request.Response) =>
    response.body as ProblemDetails;
  const open = (id: string, who: StaffName = 'marco', target: TestApi = app) =>
    readApplication(target, tokens[who], id);
  const act = (
    id: string,
    route: string,
    who: StaffName,
    target: TestApi = app,
  ) =>
    http(target)
      .post(`/api/applications/${id}/${route}`)
      .set(bearer(tokens[who]));
  const acceptance = (id: string, target: TestApi = app) =>
    http(target)
      .post(`/api/channel/applications/${id}/offer/acceptance`)
      .set(asChannel);
  const actions = (application: ApplicationView) =>
    application.history.map((entry) => entry.action);

  /** An application from the app: approved automatically and offered. */
  const fromApp = async (
    body: Record<string, unknown> = mariaFromApp(),
    target: TestApi = app,
  ): Promise<BorrowerApplicationView> => {
    keys += 1;
    return (await sendFromApp(target, `key-offers-${keys}`, body).expect(201))
      .body as BorrowerApplicationView;
  };
  /** Maria Santos's application, approved, with its offer awaiting her. */
  const mariaOffered = () => fromApp();
  /** The customer signs at the e-signature service, as the app's backend has it done. */
  const sign = (envelopeReference: string, signer = 'CUS-0001') =>
    outside.eSignature.post<Envelope>(
      `/envelopes/${envelopeReference}/signature`,
      { signerReference: signer },
    );
  /** Maria Santos's application, signed and accepted: ready for booking. */
  const mariaReady = async (): Promise<BorrowerApplicationView> => {
    const offered = await mariaOffered();
    await sign(offered.offer!.agreement.envelopeReference);
    return (await acceptance(offered.id).expect(200))
      .body as BorrowerApplicationView;
  };
  /** Joel Reyes's application: referred, recommended at ₱120,000.00 over 36 months. */
  const joelRecommended = async (): Promise<BorrowerApplicationView> => {
    const referred = await fromApp(joelFromApp());
    await act(referred.id, 'recommendation', 'paolo')
      .send({
        outcome: 'APPROVE',
        amountCentavos: 12_000_000,
        tenorMonths: 36,
        reasonCode: 'RV-INCOME-VERIFIED',
        rationale: 'Six months of payslips show a steady income.',
      })
      .expect(200);
    return referred;
  };
  /** ...and approved by Rina Aquino, which offers it to him. */
  const joelOffered = async (): Promise<ApplicationView> => {
    const recommended = await joelRecommended();
    return (await act(recommended.id, 'approve', 'rina').expect(200))
      .body as ApplicationView;
  };
  /** Maria Santos's application, approved with no offer: the e-signature service was unavailable. */
  const mariaWithoutOffer = async (): Promise<BorrowerApplicationView> => {
    await outside.eSignature.setNextCall('OUTAGE');
    return fromApp();
  };
  /**
   * The envelopes the e-signature service has prepared since this test
   * began. The service runs for the whole file and keeps what it made, as
   * it would for real, so each test counts from where it started.
   */
  let envelopesBefore = 0;
  const allEnvelopes = () =>
    outside.eSignature.readState<{
      envelopes: { envelopeReference: string; applicationReference: string }[];
    }>()!.envelopes;
  const envelopesAtTheService = () => allEnvelopes().slice(envelopesBefore);
  const offerRow = async (id: string) =>
    (
      await database.query<Record<string, unknown>[]>(
        'SELECT * FROM offers WHERE application_id = $1',
        [id],
      )
    )[0];
  /** Runs a statement with a table's guard off, as only its owner can. */
  const unguarded = async (
    table: string,
    guard: string,
    statement: string,
    parameters: unknown[] = [],
  ) => {
    await database.transaction(async (manager) => {
      await manager.query(`ALTER TABLE ${table} DISABLE TRIGGER ${guard}`);
      await manager.query(statement, parameters);
      await manager.query(`ALTER TABLE ${table} ENABLE TRIGGER ${guard}`);
    });
  };

  beforeAll(async () => {
    outside = await startOutsideServices();
    app = await startEditionTwo({
      clock: new TestClock(now),
      env: outside.env,
    });
    database = app.get(DataSource);
    tokens = await signInEveryone(app);
    applicants = await seededApplicants(app, tokens.paolo);
  });

  beforeEach(async () => {
    await clearLendingData(app);
    await outside.answerNormally();
    envelopesBefore = allEnvelopes().length;
  });

  afterAll(async () => {
    await stopEditionTwo(app);
    await outside.stop();
  });

  // ------------------------------------------- the e-signature adapter

  describe('the adapter to the e-signature service, through its port', () => {
    const port = () => app.get<ESignaturePort>(ESIGNATURE_PORT);
    const asked = (idempotencyKey: string) => ({
      idempotencyKey,
      applicationReference: 'APP-000001',
      signerReference: 'CUS-0001',
      signerName: 'Maria Santos',
    });
    const unavailable = (reason: string): unknown =>
      expect.objectContaining({ name: 'ProviderUnavailableError', reason });

    it('prepares an envelope, labelled by lending as simulated, and a repeated key is given the same one', async () => {
      const first = await port().prepare(asked('adapter-key-1'));
      const again = await port().prepare(asked('adapter-key-1'));
      const other = await port().prepare(asked('adapter-key-2'));

      expect(first).toEqual({
        provider: { provider: 'simulated-e-signature', mode: 'simulated' },
        envelopeReference: expect.stringMatching(/^ENV-\d{6}$/) as string,
        signerReference: 'CUS-0001',
        signed: false,
        signedByReference: null,
        signedAt: null,
        signatureReference: null,
      });
      expect(again).toEqual(first);
      expect(other.envelopeReference).not.toBe(first.envelopeReference);
      expect(envelopesAtTheService()).toHaveLength(2);
    });

    it('reads an envelope as the service has it: unsigned, then signed, with who signed and when', async () => {
      const prepared = await port().prepare(asked('adapter-key-3'));
      expect(await port().getEnvelope(prepared.envelopeReference)).toEqual(
        prepared,
      );

      await sign(prepared.envelopeReference);

      expect(await port().getEnvelope(prepared.envelopeReference)).toEqual({
        ...prepared,
        signed: true,
        signedByReference: 'CUS-0001',
        signedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT.*Z$/) as string,
        signatureReference: expect.stringMatching(/^SIG-\d{6}$/) as string,
      });
    });

    it('an envelope the service does not know is a fault, not an answer', async () => {
      await expect(port().getEnvelope('ENV-999999')).rejects.toThrow(
        'The e-signature service does not know the envelope.',
      );
    });

    it('reports an outage as an outage, with nothing prepared, and a silence as a timeout, with the envelope prepared', async () => {
      await outside.eSignature.setNextCall('OUTAGE');
      await expect(port().prepare(asked('adapter-key-4'))).rejects.toEqual(
        unavailable('OUTAGE'),
      );
      expect(envelopesAtTheService()).toHaveLength(0);

      await outside.eSignature.setNextCall('TIMEOUT');
      await expect(port().prepare(asked('adapter-key-4'))).rejects.toEqual(
        unavailable('TIMEOUT'),
      );
      // A timeout does the work and loses the answer (ADR-005 R7): the
      // same key then finds the envelope that was made.
      expect(envelopesAtTheService()).toHaveLength(1);
      const found = await port().prepare(asked('adapter-key-4'));
      expect(found.envelopeReference).toBe(
        envelopesAtTheService()[0].envelopeReference,
      );
      expect(envelopesAtTheService()).toHaveLength(1);
    });
  });

  // ------------------------------------------------------------ the offer

  describe('an approved application is offered to the borrower', () => {
    it('Maria Santos is offered her loan: the terms, the cost as the core quotes it, her account and an agreement, each labelled simulated', async () => {
      const view = await mariaOffered();
      const application = await open(view.id);

      expect(application.status).toBe('AUTO_APPROVED');
      expect(application.offer).toEqual({
        state: 'AWAITING_BORROWER',
        amountCentavos: 15_000_000,
        tenorMonths: 24,
        monthlyRateBp: 120,
        cost: {
          interestCentavos: 4_320_000,
          totalRepayableCentavos: 19_320_000,
          instalments: 24,
          regularInstalmentCentavos: 805_000,
          lastInstalmentCentavos: 805_000,
          provider: { provider: 'simulated-core-banking', mode: 'simulated' },
        },
        receivingAccount: {
          accountReference: 'SAV-10004821',
          provider: {
            provider: 'simulated-customer-profile',
            mode: 'simulated',
          },
        },
        agreement: {
          envelopeReference: expect.stringMatching(/^ENV-\d{6}$/) as string,
          signerName: 'Maria Santos',
          signatureReference: null,
          signedAt: null,
          provider: { provider: 'simulated-e-signature', mode: 'simulated' },
        },
        preparedAt: now.toISOString(),
        acceptedAt: null,
      });
      // The envelope is at the e-signature service, for her and for this application.
      expect(envelopesAtTheService()).toMatchObject([
        {
          envelopeReference: application.offer!.agreement.envelopeReference,
          applicationReference: application.reference,
          signerReference: 'CUS-0001',
        },
      ]);
    });

    it('Joel Reyes is offered what the approver approved, with a last instalment that differs', async () => {
      const application = await joelOffered();

      expect(application.status).toBe('APPROVED');
      expect(application.offer).toMatchObject({
        state: 'AWAITING_BORROWER',
        amountCentavos: 12_000_000,
        tenorMonths: 36,
        monthlyRateBp: 160,
        cost: {
          interestCentavos: 6_912_000,
          totalRepayableCentavos: 18_912_000,
          instalments: 36,
          regularInstalmentCentavos: 525_333,
          lastInstalmentCentavos: 525_345,
        },
        receivingAccount: { accountReference: 'SAV-10007356' },
        agreement: { signerName: 'Joel Reyes' },
      });
    });

    it('a staff member’s application is offered too', async () => {
      const maria = applicants['Maria Santos'];
      const draft = await createApplication(app, tokens.paolo, {
        applicantId: maria.id,
        productCode: 'PL',
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
        declaredMonthlyIncomeCentavos: maria.monthlyIncomeCentavos,
        monthlyObligationsCentavos: maria.monthlyObligationsCentavos,
        consentCreditBureau: true,
        consentDataProcessing: true,
        consentTerms: true,
      });
      const submitted = await submitApplication(app, tokens.paolo, draft.id);

      expect(submitted.status).toBe('AUTO_APPROVED');
      expect(submitted.offer?.state).toBe('AWAITING_BORROWER');
    });

    it('an approval by a decision run again is offered too', async () => {
      await outside.fraudCheck.setNextCall('OUTAGE');
      const referred = await fromApp();
      expect((await open(referred.id, 'paolo')).status).toBe('REFERRED');

      const again = (await act(referred.id, 'decision', 'paolo').expect(200))
        .body as ApplicationView;

      expect(again.status).toBe('AUTO_APPROVED');
      expect(again.offer?.state).toBe('AWAITING_BORROWER');
    });

    it('an application that is not approved has no offer, and no envelope', async () => {
      const referred = await fromApp(joelFromApp());
      const declined = await fromApp(
        mariaFromApp({
          customerReference: 'CUS-0003',
          requestedAmountCentavos: 5_000_000,
          requestedTenorMonths: 12,
          declaredMonthlyIncomeCentavos: 6_000_000,
          monthlyObligationsCentavos: 0,
        }),
      );

      expect((await open(referred.id, 'paolo')).offer).toBeNull();
      expect((await open(declined.id, 'paolo')).status).toBe('DECLINED');
      expect((await open(declined.id, 'paolo')).offer).toBeNull();
      expect(envelopesAtTheService()).toEqual([]);
    });

    it('the stored cost is the core’s quote, and lending calculated none of it', async () => {
      const application = await joelOffered();
      const quote = await app.get<LoanQuotePort>(LOAN_QUOTE_PORT).quoteLoan({
        principalCentavos: 12_000_000,
        tenorMonths: 36,
        monthlyRateBp: 160,
      });

      expect(application.offer!.cost).toEqual({
        interestCentavos: quote.interestCentavos,
        totalRepayableCentavos: quote.totalRepayableCentavos,
        instalments: quote.instalments,
        regularInstalmentCentavos: quote.regularInstalmentCentavos,
        lastInstalmentCentavos: quote.lastInstalmentCentavos,
        provider: quote.provider,
      });
    });

    it('the database refuses a second offer for one application', async () => {
      const view = await mariaOffered();

      await expect(
        database.query(
          `INSERT INTO offers SELECT (o).* FROM (
             SELECT o FROM offers o WHERE application_id = $1
           ) AS copied`,
          [view.id],
        ),
      ).rejects.toThrow();
      await expect(
        database.query(
          `INSERT INTO offers (
             application_id, idempotency_key, amount_centavos, tenor_months,
             monthly_rate_bp, interest_centavos, total_repayable_centavos,
             instalments, regular_instalment_centavos, last_instalment_centavos,
             quote_provider, quote_mode, receiving_account_reference,
             account_provider, account_mode, envelope_reference,
             signer_reference, signer_name, signature_provider, signature_mode,
             prepared_at
           )
           SELECT application_id, 'another-key', amount_centavos, tenor_months,
             monthly_rate_bp, interest_centavos, total_repayable_centavos,
             instalments, regular_instalment_centavos, last_instalment_centavos,
             quote_provider, quote_mode, receiving_account_reference,
             account_provider, account_mode, 'ENV-999999',
             signer_reference, signer_name, signature_provider, signature_mode,
             prepared_at
           FROM offers WHERE application_id = $1`,
          [view.id],
        ),
      ).rejects.toThrow(/offers_one_per_application/);
    });
  });

  describe('a quote that cannot be used makes no offer', () => {
    it('a total that is not the principal plus the interest: approved, no offer, the e-signature service not asked, and the history says so', async () => {
      const wrong: LoanQuotePort = {
        quoteLoan: (asked) =>
          Promise.resolve({
            provider: { provider: 'test-core', mode: 'simulated' },
            principalCentavos: asked.principalCentavos,
            tenorMonths: asked.tenorMonths,
            monthlyRateBp: asked.monthlyRateBp,
            interestCentavos: 4_000_000,
            totalRepayableCentavos: 19_320_000,
            instalments: 24,
            regularInstalmentCentavos: 805_000,
            lastInstalmentCentavos: 805_000,
          } satisfies LoanQuote),
      };
      const system = await startEditionTwo({
        clock: new TestClock(now),
        env: outside.env,
        overrides: [{ provide: LOAN_QUOTE_PORT, useValue: wrong }],
      });
      try {
        const view = await fromApp(mariaFromApp(), system);
        const application = await open(view.id, 'marco', system);

        expect(application.status).toBe('AUTO_APPROVED');
        expect(application.offer).toBeNull();
        expect(application.offerNotPrepared).toBe(
          'Offer not prepared: the core banking service gave no usable answer.',
        );
        expect(envelopesAtTheService()).toEqual([]);
      } finally {
        await system.close();
      }
    });
  });

  describe('an offer that cannot be prepared leaves the application approved', () => {
    it('the e-signature service unavailable: the request that approved still succeeds, and loan operations are told the offer can be prepared', async () => {
      const view = await mariaWithoutOffer();

      expect(view.borrowerStatus).toBe('RECEIVED');
      expect(view.offer).toBeNull();
      const forMarco = await open(view.id, 'marco');
      expect(forMarco.status).toBe('AUTO_APPROVED');
      expect(forMarco.offer).toBeNull();
      expect(forMarco.canPrepareOffer).toBe(true);
      expect(forMarco.offerNotPrepared).toBe(
        'Offer not prepared: the e-signature service did not answer (outage).',
      );
      expect(actions(forMarco)).toEqual([
        'APPLICATION_RECEIVED',
        'DECISION_MADE',
        'OFFER_NOT_PREPARED',
      ]);
    });

    it('the core unavailable: no offer, and no envelope is prepared', async () => {
      await setNextCall(app, tokens.paolo, 'CORE_BANKING', 'OUTAGE');
      const view = await fromApp();

      const application = await open(view.id);
      expect(application.status).toBe('AUTO_APPROVED');
      expect(application.offer).toBeNull();
      expect(application.offerNotPrepared).toBe(
        'Offer not prepared: the core banking service did not answer (outage).',
      );
      expect(envelopesAtTheService()).toEqual([]);
    });

    it('the customer profile service silent, at an approver’s approval: approved after the waiting time, no offer, no envelope', async () => {
      const recommended = await joelRecommended();
      await outside.customerProfile.setNextCall('TIMEOUT');

      const approved = (
        await withShortWait(app, () =>
          act(recommended.id, 'approve', 'rina').expect(200),
        )
      ).body as ApplicationView;

      expect(approved.status).toBe('APPROVED');
      expect(approved.approvedTerms).toMatchObject({
        amountCentavos: 12_000_000,
        tenorMonths: 36,
      });
      expect(approved.offer).toBeNull();
      expect((await open(recommended.id)).offerNotPrepared).toBe(
        'Offer not prepared: the customer profile service did not answer (timeout).',
      );
      expect(envelopesAtTheService()).toEqual([]);
    });

    it('an approver’s approval survives an e-signature outage', async () => {
      const recommended = await joelRecommended();
      await outside.eSignature.setNextCall('OUTAGE');

      const approved = (
        await act(recommended.id, 'approve', 'rina').expect(200)
      ).body as ApplicationView;

      expect(approved.status).toBe('APPROVED');
      expect(approved.offer).toBeNull();
      expect(actions(approved)).toContain('APPLICATION_APPROVED');
      expect(actions(approved).at(-1)).toBe('OFFER_NOT_PREPARED');
    });

    it('a customer with no account on file: approved, no offer, and the history says why', async () => {
      // A customer profile service whose data holds Nico Villareal with no account.
      const state = outside.customerProfile.readState<{
        customers: { customerReference: string; account: unknown }[];
      }>()!;
      state.customers.find(
        (customer) => customer.customerReference === 'CUS-0004',
      )!.account = null;
      const profile = await startOutside('customer-profile', { state });
      const system = await startEditionTwo({
        clock: new TestClock(now),
        env: { ...outside.env, CUSTOMER_PROFILE_URL: profile.url },
      });
      try {
        const systemTokens = await signInEveryone(system);
        // Nico Villareal's debt is 43% of his income: referred for review.
        const referred = await fromApp(
          mariaFromApp({
            customerReference: 'CUS-0004',
            declaredMonthlyIncomeCentavos: 7_000_000,
            monthlyObligationsCentavos: 3_010_000,
          }),
          system,
        );
        const send = (route: string, who: StaffName) =>
          http(system)
            .post(`/api/applications/${referred.id}/${route}`)
            .set(bearer(systemTokens[who]));
        await send('recommendation', 'paolo')
          .send({
            outcome: 'APPROVE',
            amountCentavos: 15_000_000,
            tenorMonths: 24,
          })
          .expect(200);

        const approved = (await send('approve', 'rina').expect(200))
          .body as ApplicationView;

        expect(approved.status).toBe('APPROVED');
        expect(approved.offer).toBeNull();
        const forMarco = await readApplication(
          system,
          systemTokens.marco,
          referred.id,
        );
        expect(forMarco.offerNotPrepared).toBe(
          'Offer not prepared: the customer has no account on file.',
        );
        expect(
          forMarco.checklist?.find((line) => line.id === 'RECEIVING_ACCOUNT')
            ?.met,
        ).toBe(false);
      } finally {
        await system.close();
        await profile.stop();
      }
    });
  });

  describe('preparing an offer again', () => {
    it('Marco Bautista has the offer prepared, and the request and the offer are recorded', async () => {
      const view = await mariaWithoutOffer();

      const prepared = (await act(view.id, 'offer', 'marco').expect(200))
        .body as ApplicationView;

      expect(prepared.status).toBe('AUTO_APPROVED');
      expect(prepared.offer?.state).toBe('AWAITING_BORROWER');
      expect(prepared.canPrepareOffer).toBe(false);
      expect(prepared.offerNotPrepared).toBeNull();
      const [asked, made] = prepared.history.slice(-2);
      expect(asked).toMatchObject({
        action: 'OFFER_PREPARATION_REQUESTED',
        actor: { name: 'Marco Bautista', role: 'LOAN_OPS' },
        fromStatus: 'AUTO_APPROVED',
        toStatus: 'AUTO_APPROVED',
      });
      expect(made).toMatchObject({
        action: 'OFFER_PREPARED',
        actor: { name: 'System', role: null },
        simulated: true,
      });
    });

    it('Ella Reyes may ask too', async () => {
      const view = await mariaWithoutOffer();

      const prepared = (await act(view.id, 'offer', 'ella').expect(200))
        .body as ApplicationView;

      expect(prepared.offer?.state).toBe('AWAITING_BORROWER');
    });

    it('a preparation that fails again is answered with 200, and the offer can still be asked for', async () => {
      const view = await mariaWithoutOffer();
      await outside.eSignature.setNextCall('OUTAGE');

      const still = (await act(view.id, 'offer', 'marco').expect(200))
        .body as ApplicationView;

      expect(still.status).toBe('AUTO_APPROVED');
      expect(still.offer).toBeNull();
      expect(still.canPrepareOffer).toBe(true);
      expect(actions(still).slice(-2)).toEqual([
        'OFFER_PREPARATION_REQUESTED',
        'OFFER_NOT_PREPARED',
      ]);
    });

    it('an envelope prepared whose answer was lost is used again: one envelope, the one the offer names', async () => {
      // A timeout: the service prepares the envelope and does not answer.
      await outside.eSignature.setNextCall('TIMEOUT');
      const view = (
        await withShortWait(app, () =>
          sendFromApp(app, 'key-lost-answer').expect(201),
        )
      ).body as BorrowerApplicationView;
      expect(view.offer).toBeNull();
      expect(envelopesAtTheService()).toHaveLength(1);

      const prepared = (await act(view.id, 'offer', 'marco').expect(200))
        .body as ApplicationView;

      expect(envelopesAtTheService()).toHaveLength(1);
      expect(prepared.offer?.agreement.envelopeReference).toBe(
        envelopesAtTheService()[0].envelopeReference,
      );
    });

    it('two requests at the same moment: one offer, one envelope, and the second is refused with 409', async () => {
      const view = await mariaWithoutOffer();

      const responses = await sendTogether(app, view.id, [
        act(view.id, 'offer', 'marco'),
        act(view.id, 'offer', 'ella'),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 409,
      ]);
      expect(await database.query('SELECT 1 FROM offers')).toHaveLength(1);
      expect(envelopesAtTheService()).toHaveLength(1);
    });
  });

  describe('preparing an offer needs an approved application without one', () => {
    it.each<StaffName>(['paolo', 'rina'])(
      '%s is refused with 403, and no service is asked',
      async (who) => {
        const view = await mariaWithoutOffer();

        const response = await act(view.id, 'offer', who).expect(403);

        expect(problem(response).type).toBe('/problems/not-permitted');
        expect(envelopesAtTheService()).toEqual([]);
        expect((await open(view.id)).offer).toBeNull();
      },
    );

    it('the channel identity is refused with 403, and a caller without a session with 401', async () => {
      const view = await mariaWithoutOffer();
      const route = `/api/applications/${view.id}/offer`;

      const asApp = await http().post(route).set(asChannel).expect(403);
      const nobody = await http().post(route).expect(401);

      expect(problem(asApp).type).toBe('/problems/not-permitted');
      expect(problem(nobody).type).toBe('/problems/not-signed-in');
    });

    it('a request that carries anything, or a malformed id, is refused with 400', async () => {
      const view = await mariaWithoutOffer();

      const withBody = await act(view.id, 'offer', 'marco')
        .send({ amountCentavos: 1 })
        .expect(400);
      const badId = await act('not-an-id', 'offer', 'marco').expect(400);

      for (const response of [withBody, badId]) {
        expect(problem(response).type).toBe('/problems/validation-failed');
      }
      expect((await open(view.id)).offer).toBeNull();
    });

    it('an application not yet approved, or that does not exist, is not found', async () => {
      const referred = await fromApp(joelFromApp());

      for (const id of [referred.id, '6f1c2e0a-0000-4000-8000-00000000dead']) {
        const response = await act(id, 'offer', 'marco').expect(404);
        expect(problem(response).type).toBe('/problems/not-found');
      }
    });

    it('an application that already has an offer, awaiting or signed, is refused with 409, and has one envelope still', async () => {
      const awaiting = await mariaOffered();
      const ready = await mariaReady();

      for (const id of [awaiting.id, ready.id]) {
        const response = await act(id, 'offer', 'marco').expect(409);
        expect(problem(response).type).toBe('/problems/wrong-state');
      }
      expect(envelopesAtTheService()).toHaveLength(2);
    });
  });

  // ------------------------------------------------------- accepting

  describe('the borrower accepts and signs', () => {
    it('Maria Santos accepts: ready for booking, with the acceptance, the signing time the service gave and the signature reference', async () => {
      const offered = await mariaOffered();
      const signature = (await sign(offered.offer!.agreement.envelopeReference))
        .body;

      const response = await acceptance(offered.id).expect(200);
      const view = response.body as BorrowerApplicationView;

      expect(view.borrowerStatus).toBe('SIGNED');
      expect(view.offer).toMatchObject({
        state: 'ACCEPTED',
        acceptedAt: now.toISOString(),
        agreement: {
          signatureReference: signature.signatureReference,
          signedAt: signature.signedAt,
        },
      });
      expect(signature.signatureReference).toMatch(/^SIG-\d{6}$/);
      const application = await open(offered.id);
      expect(application.status).toBe('READY_FOR_BOOKING');
      expect(application.offer?.state).toBe('ACCEPTED');
    });

    it('Joel Reyes accepts his counter-offer', async () => {
      const offered = await joelOffered();
      await sign(offered.offer!.agreement.envelopeReference, 'CUS-0002');

      await acceptance(offered.id).expect(200);

      expect((await open(offered.id)).status).toBe('READY_FOR_BOOKING');
    });

    it('the acceptance and the checklist are recorded: the app on her behalf, then the system', async () => {
      const offered = await mariaOffered();
      const signature = (await sign(offered.offer!.agreement.envelopeReference))
        .body;
      await acceptance(offered.id).expect(200);

      const application = await open(offered.id);
      const [accepted, passed] = application.history.slice(-2);

      expect(accepted).toMatchObject({
        action: 'OFFER_ACCEPTED',
        actor: { name: 'WhiteBank app (simulated)', role: 'CHANNEL_APP' },
        fromStatus: 'AUTO_APPROVED',
        toStatus: 'READY_FOR_BOOKING',
        simulated: true,
        summary: `Maria Santos accepted the offer and signed the agreement in the WhiteBank app (simulated): signature ${signature.signatureReference}.`,
      });
      expect(passed).toMatchObject({
        action: 'CHECKLIST_PASSED',
        actor: { name: 'System', role: null },
        fromStatus: 'READY_FOR_BOOKING',
        toStatus: 'READY_FOR_BOOKING',
        summary:
          'Pre-booking checklist passed: approval complete, offer accepted, agreement signed, receiving account on file.',
      });
    });

    it('the offer prepared is recorded, with the terms, the cost, the envelope and the account', async () => {
      const offered = await mariaOffered();
      const application = await open(offered.id);
      const entry = application.history.find(
        (one) => one.action === 'OFFER_PREPARED',
      );

      expect(entry).toMatchObject({
        actor: { name: 'System', role: null },
        fromStatus: 'AUTO_APPROVED',
        toStatus: 'AUTO_APPROVED',
        simulated: true,
        summary: `Offer prepared: ₱150,000.00 over 24 months at 1.20% a month, ₱193,200.00 to repay in 24 instalments. Agreement ${application.offer!.agreement.envelopeReference} sent for signature. Funds to the account ending 4821.`,
      });
    });
  });

  describe('an acceptance rests on the e-signature service’s word', () => {
    it('an agreement that is not signed is refused with 422, and nothing is recorded', async () => {
      const offered = await mariaOffered();
      const before = await open(offered.id);

      const response = await acceptance(offered.id).expect(422);

      expect(problem(response).type).toBe('/problems/agreement-not-signed');
      const after = await open(offered.id);
      expect(after.status).toBe('AUTO_APPROVED');
      expect(after.offer?.acceptedAt).toBeNull();
      expect(after.history).toEqual(before.history);
    });

    it.each([
      [
        'signed by someone else',
        { signedByReference: 'CUS-0002' },
        422,
        '/problems/agreement-not-signed',
      ],
      [
        'signed, with a signing time of "yesterday"',
        { signedAt: 'yesterday' },
        503,
        '/problems/service-unavailable',
      ],
      [
        'signed, with a signature reference of 101 characters',
        { signatureReference: 'S'.repeat(101) },
        503,
        '/problems/service-unavailable',
      ],
    ])(
      'an e-signature service that answers "%s" is refused',
      async (_name, change, status, type) => {
        const offered = await mariaOffered();
        const saying: ESignaturePort = {
          prepare: () => Promise.reject(new Error('not asked in this test')),
          getEnvelope: (envelopeReference) =>
            Promise.resolve({
              provider: { provider: 'test-e-signature', mode: 'simulated' },
              envelopeReference,
              signerReference: 'CUS-0001',
              signed: true,
              signedByReference: 'CUS-0001',
              signedAt: '2026-12-01T02:05:00.000Z',
              signatureReference: 'SIG-000001',
              ...change,
            }),
        };
        const system = await startEditionTwo({
          clock: new TestClock(now),
          env: outside.env,
          overrides: [{ provide: ESIGNATURE_PORT, useValue: saying }],
        });
        try {
          const response = await acceptance(offered.id, system).expect(status);

          expect(problem(response).type).toBe(type);
          const after = await open(offered.id);
          expect(after.status).toBe('AUTO_APPROVED');
          expect(after.offer?.acceptedAt).toBeNull();
        } finally {
          await system.close();
        }
      },
    );

    it('the e-signature service unavailable: 503, nothing recorded, and the repeat succeeds', async () => {
      const offered = await mariaOffered();
      await sign(offered.offer!.agreement.envelopeReference);
      await outside.eSignature.setNextCall('OUTAGE');

      const failed = await acceptance(offered.id).expect(503);

      expect(problem(failed).type).toBe('/problems/service-unavailable');
      expect((await open(offered.id)).status).toBe('AUTO_APPROVED');

      await acceptance(offered.id).expect(200);
      expect((await open(offered.id)).status).toBe('READY_FOR_BOOKING');
    });

    it('the e-signature service silent: 503 after the waiting time', async () => {
      const offered = await mariaOffered();
      await sign(offered.offer!.agreement.envelopeReference);
      await outside.eSignature.setNextCall('TIMEOUT');

      const failed = await withShortWait(app, () =>
        acceptance(offered.id).expect(503),
      );

      expect(problem(failed).type).toBe('/problems/service-unavailable');
      expect((await open(offered.id)).status).toBe('AUTO_APPROVED');
    });
  });

  describe('accepting is safe to repeat', () => {
    it('a second acceptance changes nothing and asks no service', async () => {
      const ready = await mariaReady();
      const before = await open(ready.id);
      // If the service were asked, this outage would be used up.
      await outside.eSignature.setNextCall('OUTAGE');

      const again = await acceptance(ready.id).expect(200);

      expect((again.body as BorrowerApplicationView).borrowerStatus).toBe(
        'SIGNED',
      );
      const after = await open(ready.id);
      expect(after.offer).toEqual(before.offer);
      expect(after.history).toEqual(before.history);
      expect(
        (await outside.eSignature.get<{ nextCall: string }>('/control'))
          .nextCall,
      ).toBe('OUTAGE');
    });

    it('an acceptance repeated after the loan is booked is answered as released, and changes nothing', async () => {
      const ready = await mariaReady();
      await act(ready.id, 'booking', 'marco').expect(200);
      await act(ready.id, 'booking/check', 'ella').expect(200);
      const before = await open(ready.id);
      expect(before.status).toBe('BOOKED');

      const again = await acceptance(ready.id).expect(200);

      expect((again.body as BorrowerApplicationView).borrowerStatus).toBe(
        'RELEASED',
      );
      expect((await open(ready.id)).history).toEqual(before.history);
    });

    it('four acceptances at the same moment record one', async () => {
      const offered = await mariaOffered();
      await sign(offered.offer!.agreement.envelopeReference);

      const responses = await sendTogether(
        app,
        offered.id,
        Array.from({ length: 4 }, () => acceptance(offered.id)),
      );

      expect(responses.map((response) => response.status)).toEqual([
        200, 200, 200, 200,
      ]);
      const application = await open(offered.id);
      expect(application.status).toBe('READY_FOR_BOOKING');
      expect(
        actions(application).filter((one) => one === 'OFFER_ACCEPTED'),
      ).toHaveLength(1);
      expect(
        actions(application).filter((one) => one === 'CHECKLIST_PASSED'),
      ).toHaveLength(1);
    });

    it('an acceptance and its entries are saved together', async () => {
      const offered = await mariaOffered();
      await sign(offered.offer!.agreement.envelopeReference);
      await database.query(`
        CREATE FUNCTION test_refuse_history() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'test fault: history cannot be stored';
        END;
        $$`);
      await database.query(`
        CREATE TRIGGER test_refuse_history
        BEFORE INSERT ON case_history
        FOR EACH ROW EXECUTE FUNCTION test_refuse_history()`);
      try {
        await acceptance(offered.id).expect(500);
      } finally {
        await database.query(
          'DROP TRIGGER test_refuse_history ON case_history',
        );
        await database.query('DROP FUNCTION test_refuse_history');
      }

      const after = await open(offered.id);
      expect(after.status).toBe('AUTO_APPROVED');
      expect(after.offer?.acceptedAt).toBeNull();
      expect((await offerRow(offered.id)).checklist).toBeNull();
    });
  });

  describe('accepting needs an offer awaiting the borrower', () => {
    it.each<StaffName>(['paolo', 'rina', 'marco', 'ella'])(
      '%s cannot accept for the borrower: 403',
      async (who) => {
        const offered = await mariaOffered();
        await sign(offered.offer!.agreement.envelopeReference);

        const response = await http()
          .post(`/api/channel/applications/${offered.id}/offer/acceptance`)
          .set(bearer(tokens[who]))
          .expect(403);

        expect(problem(response).type).toBe('/problems/not-permitted');
        expect((await open(offered.id)).status).toBe('AUTO_APPROVED');
      },
    );

    it('an acceptance without a credential is refused with 401', async () => {
      const offered = await mariaOffered();

      const response = await http()
        .post(`/api/channel/applications/${offered.id}/offer/acceptance`)
        .expect(401);

      expect(problem(response).type).toBe('/problems/not-signed-in');
    });

    it('an acceptance that carries anything, or a malformed id, is refused with 400', async () => {
      const offered = await mariaOffered();
      await sign(offered.offer!.agreement.envelopeReference);

      const withBody = await acceptance(offered.id)
        .send({ signed: true })
        .expect(400);
      const badId = await acceptance('not-an-id').expect(400);

      for (const response of [withBody, badId]) {
        expect(problem(response).type).toBe('/problems/validation-failed');
      }
      expect((await open(offered.id)).status).toBe('AUTO_APPROVED');
    });

    it('an unknown application, or a draft, is not found', async () => {
      const draft = await createApplication(app, tokens.paolo, {
        applicantId: applicants['Maria Santos'].id,
        productCode: 'PL',
      });

      for (const id of [draft.id, '6f1c2e0a-0000-4000-8000-00000000dead']) {
        const response = await acceptance(id).expect(404);
        expect(problem(response).type).toBe('/problems/not-found');
      }
    });

    it('an application with no offer is refused with 409, and the e-signature service is not asked', async () => {
      const referred = await fromApp(joelFromApp());
      const declined = await fromApp(
        mariaFromApp({
          customerReference: 'CUS-0003',
          requestedAmountCentavos: 5_000_000,
          requestedTenorMonths: 12,
          declaredMonthlyIncomeCentavos: 6_000_000,
          monthlyObligationsCentavos: 0,
        }),
      );
      const withoutOffer = await mariaWithoutOffer();
      await outside.eSignature.setNextCall('OUTAGE');

      for (const id of [referred.id, declined.id, withoutOffer.id]) {
        const response = await acceptance(id).expect(409);
        expect(problem(response).type).toBe('/problems/wrong-state');
      }
      expect(
        (await outside.eSignature.get<{ nextCall: string }>('/control'))
          .nextCall,
      ).toBe('OUTAGE');
    });
  });

  // -------------------------------------------------------- the checklist

  describe('the pre-booking checklist', () => {
    const lines = (application: ApplicationView) =>
      Object.fromEntries(
        (application.checklist ?? []).map((line) => [
          line.id,
          [line.met, line.detail],
        ]),
      );

    it('while the offer awaits the borrower: the approval and the account met, the other two waiting for her', async () => {
      const offered = await mariaOffered();

      expect(lines(await open(offered.id))).toEqual({
        APPROVAL: [true, 'Approved automatically by policy v2.'],
        OFFER_ACCEPTED: [false, 'Waiting for the borrower to accept.'],
        AGREEMENT_SIGNED: [false, 'Waiting for the borrower to sign.'],
        RECEIVING_ACCOUNT: [true, 'The funds go to the account ending 4821.'],
      });
    });

    it('once signed: all four met, with the signature reference and the time of signing, and kept on the offer as it stood', async () => {
      const ready = await mariaReady();
      const application = await open(ready.id);

      expect(application.checklist?.map((line) => line.met)).toEqual([
        true,
        true,
        true,
        true,
      ]);
      const signed = application.checklist?.find(
        (line) => line.id === 'AGREEMENT_SIGNED',
      );
      expect(signed).toMatchObject({
        detail: `Signed: signature ${application.offer!.agreement.signatureReference}.`,
        at: application.offer!.agreement.signedAt,
      });
      const stored = (await offerRow(ready.id)).checklist as {
        evaluatedAt: string;
        lines: { id: string; met: boolean }[];
      };
      expect(stored.evaluatedAt).toBe(now.toISOString());
      expect(stored.lines.map((line) => [line.id, line.met])).toEqual([
        ['APPROVAL', true],
        ['OFFER_ACCEPTED', true],
        ['AGREEMENT_SIGNED', true],
        ['RECEIVING_ACCOUNT', true],
      ]);
    });

    it('names the approver when a person approved', async () => {
      const offered = await joelOffered();

      expect(lines(await open(offered.id)).APPROVAL).toEqual([
        true,
        'Approved by Rina Aquino.',
      ]);
    });

    it('with no offer: the approval met, and the other three say no offer has been prepared', async () => {
      const view = await mariaWithoutOffer();

      expect(lines(await open(view.id))).toEqual({
        APPROVAL: [true, 'Approved automatically by policy v2.'],
        OFFER_ACCEPTED: [false, 'No offer has been prepared.'],
        AGREEMENT_SIGNED: [false, 'No offer has been prepared.'],
        RECEIVING_ACCOUNT: [false, 'No offer has been prepared.'],
      });
    });

    it('no checklist before approval', async () => {
      const referred = await fromApp(joelFromApp());

      expect((await open(referred.id, 'paolo')).checklist).toBeNull();
    });

    it('no route sets a line', async () => {
      const offered = await mariaOffered();
      const before = (await open(offered.id)).checklist;
      const met = {
        checklist: before?.map((line) => ({ ...line, met: true })),
      };
      const address = `/api/applications/${offered.id}`;
      const attempts = [
        http().put(address),
        http().post(address),
        http().put(`${address}/checklist`),
        http().patch(`${address}/checklist`),
        http().post(`${address}/checklist`),
      ];

      for (const attempt of attempts) {
        const response = await attempt.set(bearer(tokens.marco)).send(met);
        expect(response.status).toBe(404);
        // No such route: answered as any address that nothing serves.
        expect(problem(response).type).toBe('about:blank');
      }
      expect((await open(offered.id)).checklist).toEqual(before);
    });
  });

  // --------------------------------------------------- documents, permanence

  describe('documents', () => {
    it('the agreement while it awaits the signature, and once signed: simulated, with no file', async () => {
      const offered = await mariaOffered();
      const awaiting = await open(offered.id);

      expect(awaiting.documents).toEqual([
        {
          kind: 'LOAN_AGREEMENT',
          title: 'Loan agreement and disclosure statement',
          state: 'SENT_FOR_SIGNATURE',
          envelopeReference: awaiting.offer!.agreement.envelopeReference,
          signatureReference: null,
          signedAt: null,
          hasFile: false,
          provider: { provider: 'simulated-e-signature', mode: 'simulated' },
        },
      ]);

      const signature = (
        await sign(awaiting.offer!.agreement.envelopeReference)
      ).body;
      await acceptance(offered.id).expect(200);

      expect((await open(offered.id)).documents).toMatchObject([
        {
          state: 'SIGNED',
          signatureReference: signature.signatureReference,
          signedAt: signature.signedAt,
          hasFile: false,
        },
      ]);
    });

    it('no documents without an offer', async () => {
      const referred = await fromApp(joelFromApp());

      expect((await open(referred.id, 'paolo')).documents).toEqual([]);
    });
  });

  describe('an offer is permanent', () => {
    it.each([
      ['its amount', 'amount_centavos = amount_centavos + 1'],
      [
        'its total to repay',
        'total_repayable_centavos = total_repayable_centavos + 1',
      ],
      ['its receiving account', `receiving_account_reference = 'SAV-10007356'`],
      ['its envelope', `envelope_reference = 'ENV-999999'`],
      ['its key', `idempotency_key = 'another'`],
      ['its signer', `signer_reference = 'CUS-0002'`],
    ])('%s cannot be changed', async (_name, change) => {
      const offered = await mariaOffered();

      await expect(
        database.query(
          `UPDATE offers SET ${change} WHERE application_id = $1`,
          [offered.id],
        ),
      ).rejects.toThrow(/cannot be changed|offers_cost_adds_up/);
    });

    it('an acceptance is written once: it cannot be changed or cleared', async () => {
      const ready = await mariaReady();
      const change = (set: string) =>
        database.query(`UPDATE offers SET ${set} WHERE application_id = $1`, [
          ready.id,
        ]);

      await expect(
        change(`accepted_at = accepted_at + interval '1 hour'`),
      ).rejects.toThrow(/an acceptance is recorded once/);
      await expect(
        change(`signature_reference = 'SIG-999999'`),
      ).rejects.toThrow(/an acceptance is recorded once/);
      await expect(
        change(
          'accepted_at = NULL, signed_at = NULL, signature_reference = NULL, checklist = NULL',
        ),
      ).rejects.toThrow(/an acceptance is recorded once/);
      // An acceptance is whole or absent.
      const awaiting = await mariaOffered();
      await expect(
        database.query(
          'UPDATE offers SET accepted_at = now() WHERE application_id = $1',
          [awaiting.id],
        ),
      ).rejects.toThrow(/offers_acceptance_is_whole/);
    });

    it('an offer cannot be removed, one at a time or all at once', async () => {
      const offered = await mariaOffered();

      await expect(
        database.query('DELETE FROM offers WHERE application_id = $1', [
          offered.id,
        ]),
      ).rejects.toThrow(/offers are permanent: DELETE is not allowed/);
      await expect(database.query('TRUNCATE offers')).rejects.toThrow(
        /offers are permanent: TRUNCATE is not allowed/,
      );
    });

    it('a stored offer names its tenant', async () => {
      const offered = await mariaOffered();

      expect((await offerRow(offered.id)).tenant_id).toBe('whitebank');
    });
  });

  // ------------------------------------------------------------ who sees what

  describe('who sees an offer', () => {
    it('loan operations open an application ready for booking, whole', async () => {
      const ready = await mariaReady();

      for (const who of ['marco', 'ella'] as const) {
        const application = await open(ready.id, who);
        expect(application.status).toBe('READY_FOR_BOOKING');
        expect(application.offer?.state).toBe('ACCEPTED');
        expect(application.documents).toHaveLength(1);
        expect(application.checklist).toHaveLength(4);
        expect(application.decision).not.toBeNull();
      }
    });

    it('a loan officer sees the offer and is not told it can be prepared; loan operations are', async () => {
      const view = await mariaWithoutOffer();

      expect((await open(view.id, 'paolo')).canPrepareOffer).toBe(false);
      expect((await open(view.id, 'marco')).canPrepareOffer).toBe(true);
      expect((await open(view.id, 'ella')).canPrepareOffer).toBe(true);
    });

    it('the bookings list includes an application awaiting the borrower and one ready for booking', async () => {
      const awaiting = await mariaOffered();
      const ready = await mariaReady();

      const response = await http()
        .get('/api/bookings')
        .set(bearer(tokens.marco))
        .expect(200);
      const listed = Object.fromEntries(
        (response.body as { id: string; status: string }[]).map((one) => [
          one.id,
          one.status,
        ]),
      );

      expect(listed).toEqual({
        [awaiting.id]: 'AUTO_APPROVED',
        [ready.id]: 'READY_FOR_BOOKING',
      });
    });

    it('the app is told of the offer, each part naming its provider, and of none before one is prepared', async () => {
      const offered = await mariaOffered();
      const referred = await fromApp(joelFromApp());

      const [marias] = await listForCustomer(app, 'CUS-0001');
      const [joels] = await listForCustomer(app, 'CUS-0002');

      expect(marias.id).toBe(offered.id);
      expect(marias.borrowerStatus).toBe('OFFER_READY');
      expect(marias.offer).toMatchObject({
        amountCentavos: 15_000_000,
        tenorMonths: 24,
        monthlyRateBp: 120,
        cost: {
          totalRepayableCentavos: 19_320_000,
          instalments: 24,
          regularInstalmentCentavos: 805_000,
          provider: { provider: 'simulated-core-banking', mode: 'simulated' },
        },
        receivingAccount: {
          accountReference: 'SAV-10004821',
          provider: {
            provider: 'simulated-customer-profile',
            mode: 'simulated',
          },
        },
        agreement: {
          signerName: 'Maria Santos',
          provider: { provider: 'simulated-e-signature', mode: 'simulated' },
        },
      });
      expect(joels.id).toBe(referred.id);
      expect(joels.borrowerStatus).toBe('RECEIVED');
      expect(joels.offer).toBeNull();
    });
  });

  // ------------------------------------------------- booking in edition 2.0

  describe('in edition 2.0 a booking needs a passed checklist', () => {
    const notMet = (response: request.Response) =>
      (problem(response).errors ?? []).map((error) => error.field);

    it('a signed application is submitted for booking, and booked, and the entry says it was ready', async () => {
      const ready = await mariaReady();

      const pending = (await act(ready.id, 'booking', 'marco').expect(200))
        .body as ApplicationView;

      expect(pending.status).toBe('BOOKING_PENDING_CHECK');
      expect(pending.booking).toMatchObject({
        amountCentavos: 15_000_000,
        tenorMonths: 24,
        monthlyRateBp: 120,
      });
      expect(pending.history.at(-1)).toMatchObject({
        action: 'BOOKING_SUBMITTED',
        actor: { name: 'Marco Bautista', role: 'LOAN_OPS' },
        fromStatus: 'READY_FOR_BOOKING',
        toStatus: 'BOOKING_PENDING_CHECK',
        summary:
          'Submitted for booking: ₱150,000.00 over 24 months at 1.20% a month.',
      });

      const booked = (await act(ready.id, 'booking/check', 'ella').expect(200))
        .body as ApplicationView;
      expect(booked.status).toBe('BOOKED');
      // The loan costs what she signed.
      expect(booked.loanAccount?.totalRepayableCentavos).toBe(
        booked.offer!.cost.totalRepayableCentavos,
      );
    });

    it('an offer the borrower has not signed cannot be booked: 422, listing the two lines', async () => {
      const offered = await mariaOffered();

      const response = await act(offered.id, 'booking', 'marco').expect(422);

      expect(problem(response).type).toBe('/problems/checklist-not-passed');
      expect(notMet(response)).toEqual(['OFFER_ACCEPTED', 'AGREEMENT_SIGNED']);
      expect((await open(offered.id)).booking).toBeNull();
    });

    it('an approved application with no offer cannot be booked: 422, listing three lines', async () => {
      const view = await mariaWithoutOffer();

      const response = await act(view.id, 'booking', 'marco').expect(422);

      expect(problem(response).type).toBe('/problems/checklist-not-passed');
      expect(notMet(response)).toEqual([
        'OFFER_ACCEPTED',
        'AGREEMENT_SIGNED',
        'RECEIVING_ACCOUNT',
      ]);
      expect((await open(view.id)).booking).toBeNull();
    });

    it('an approver’s approval awaiting the borrower cannot be booked', async () => {
      const offered = await joelOffered();

      const response = await act(offered.id, 'booking', 'marco').expect(422);

      expect(problem(response).type).toBe('/problems/checklist-not-passed');
    });

    it('the checklist is checked as the booking is stored: a ready application whose offer no longer bears it out is refused', async () => {
      const ready = await mariaReady();
      await unguarded(
        'offers',
        'offers_are_permanent',
        `UPDATE offers SET accepted_at = NULL, signed_at = NULL,
           signature_reference = NULL, checklist = NULL
         WHERE application_id = $1`,
        [ready.id],
      );

      const response = await act(ready.id, 'booking', 'marco').expect(422);

      expect(problem(response).type).toBe('/problems/checklist-not-passed');
      expect(notMet(response)).toEqual(['OFFER_ACCEPTED', 'AGREEMENT_SIGNED']);
      expect((await open(ready.id)).booking).toBeNull();
    });
  });

  describe('the order of a submission’s refusals in edition 2.0', () => {
    it('the role is refused before the checklist is looked at', async () => {
      const offered = await mariaOffered();

      for (const who of ['paolo', 'ella'] as const) {
        const response = await act(offered.id, 'booking', who).expect(403);
        expect(problem(response).type).toBe('/problems/not-permitted');
      }
    });

    it('a submission that carries anything is refused before the checklist', async () => {
      const offered = await mariaOffered();

      const response = await act(offered.id, 'booking', 'marco')
        .send({ force: true })
        .expect(400);

      expect(problem(response).type).toBe('/problems/validation-failed');
    });

    it('an application not yet approved is not found', async () => {
      const referred = await fromApp(joelFromApp());

      const response = await act(referred.id, 'booking', 'marco').expect(404);

      expect(problem(response).type).toBe('/problems/not-found');
    });

    it('a status past the submission is a wrong state, and checking or retrying a ready application too', async () => {
      const ready = await mariaReady();
      for (const [route, who] of [
        ['booking/check', 'ella'],
        ['booking/retry', 'marco'],
      ] as const) {
        const response = await act(ready.id, route, who).expect(409);
        expect(problem(response).type).toBe('/problems/wrong-state');
      }

      await act(ready.id, 'booking', 'marco').expect(200);
      const pending = await act(ready.id, 'booking', 'marco').expect(409);
      await act(ready.id, 'booking/check', 'ella').expect(200);
      const booked = await act(ready.id, 'booking', 'marco').expect(409);

      for (const response of [pending, booked]) {
        expect(problem(response).type).toBe('/problems/wrong-state');
      }
    });
  });

  describe('what may be done about booking in edition 2.0', () => {
    it('the submission is offered for a ready application only, and to loan operations only', async () => {
      const awaiting = await mariaOffered();
      const ready = await mariaReady();

      expect((await open(awaiting.id, 'marco')).bookingActions.actions).toEqual(
        [],
      );
      expect((await open(awaiting.id, 'ella')).bookingActions.actions).toEqual(
        [],
      );
      expect((await open(ready.id, 'marco')).bookingActions.actions).toEqual([
        'SUBMIT',
      ]);
      expect((await open(ready.id, 'ella')).bookingActions.actions).toEqual([]);
    });
  });
});

/** The simulated core's quote, through its port, in process. */
describe('The simulated core quotes a loan (in process, real PostgreSQL)', () => {
  let app: TestApi;
  let core: LoanQuotePort;
  let token: string;

  beforeAll(async () => {
    app = await startApi();
    await clearLendingData(app);
    core = app.get<LoanQuotePort>(LOAN_QUOTE_PORT);
    token = (await signInEveryone(app)).paolo;
  });
  afterAll(async () => {
    await clearLendingData(app);
    await app.close();
  });
  const accounts = async () =>
    (
      await app
        .get(DataSource)
        .query<{ count: number }[]>(
          'SELECT count(*)::int AS count FROM simulated_core_accounts',
        )
    )[0].count;

  it('quotes Maria Santos’s loan, labelled simulated, and opens no account', async () => {
    const quote = await core.quoteLoan({
      principalCentavos: 15_000_000,
      tenorMonths: 24,
      monthlyRateBp: 120,
    });

    expect(quote).toEqual({
      provider: { provider: 'simulated-core-banking', mode: 'simulated' },
      principalCentavos: 15_000_000,
      tenorMonths: 24,
      monthlyRateBp: 120,
      interestCentavos: 4_320_000,
      totalRepayableCentavos: 19_320_000,
      instalments: 24,
      regularInstalmentCentavos: 805_000,
      lastInstalmentCentavos: 805_000,
    });
    expect(await accounts()).toBe(0);
  });

  it('quotes a loan whose last instalment differs', async () => {
    expect(
      await core.quoteLoan({
        principalCentavos: 12_000_000,
        tenorMonths: 36,
        monthlyRateBp: 160,
      }),
    ).toMatchObject({
      interestCentavos: 6_912_000,
      totalRepayableCentavos: 18_912_000,
      instalments: 36,
      regularInstalmentCentavos: 525_333,
      lastInstalmentCentavos: 525_345,
    });
  });

  it('a quote equals the account later opened on the same terms: the interest, the total and every instalment', async () => {
    const terms = {
      principalCentavos: 12_000_000,
      tenorMonths: 36,
      monthlyRateBp: 160,
    };
    const quote = await core.quoteLoan(terms);

    const account = await app
      .get<CoreBankingPort>(CORE_BANKING_PORT)
      .openLoanAccount({
        ...terms,
        idempotencyKey: 'quote-then-account',
        applicationReference: 'APP-000001',
        borrower: {
          reference: 'APL-0002',
          fullName: 'Joel Reyes',
          dateOfBirth: '1990-07-22',
        },
        openingDate: '2026-12-01',
      });

    expect({
      interestCentavos: account.interestCentavos,
      totalRepayableCentavos: account.totalRepayableCentavos,
      instalments: account.schedule.length,
    }).toEqual({
      interestCentavos: quote.interestCentavos,
      totalRepayableCentavos: quote.totalRepayableCentavos,
      instalments: quote.instalments,
    });
    // Every instalment: all but the last are the regular one, and the last
    // is the one the quote names.
    const amounts = account.schedule.map((one) => one.amountCentavos);
    expect(amounts.slice(0, -1)).toEqual(
      Array.from({ length: 35 }, () => quote.regularInstalmentCentavos),
    );
    expect(amounts.at(-1)).toBe(quote.lastInstalmentCentavos);
    expect(quote.lastInstalmentCentavos).not.toBe(
      quote.regularInstalmentCentavos,
    );
  });

  it('refuses to quote terms it cannot calculate', async () => {
    const terms = {
      principalCentavos: 15_000_000,
      tenorMonths: 24,
      monthlyRateBp: 120,
    };
    for (const change of [
      { tenorMonths: 0 },
      { principalCentavos: 1000.5 },
      { monthlyRateBp: -1 },
      { tenorMonths: 601 },
    ]) {
      await expect(core.quoteLoan({ ...terms, ...change })).rejects.toThrow();
    }
  });

  it('a quote uses up a failure armed at core banking: the first gets no answer, the second is answered', async () => {
    await setNextCall(app, token, 'CORE_BANKING', 'OUTAGE');
    const terms = {
      principalCentavos: 15_000_000,
      tenorMonths: 24,
      monthlyRateBp: 120,
    };

    await expect(core.quoteLoan(terms)).rejects.toThrow(/unavailable/);
    expect((await core.quoteLoan(terms)).totalRepayableCentavos).toBe(
      19_320_000,
    );
  });
});
