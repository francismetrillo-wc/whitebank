import {
  type CoreBankingPort,
  type DisbursementPort,
  type DisbursementReceipt,
  type LoanAccount,
  type OpenLoanAccountRequest,
  type ReleaseFundsRequest,
} from '@whitebank/contracts';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationView,
} from '../../src/applications/application.types';
import type { BookingItemView } from '../../src/booking/booking.types';
import type { ProblemDetails } from '../../src/common/problem-details';
import { SimulatedCoreBanking } from '../../src/simulators/simulated-core-banking';
import { SimulatedDisbursement } from '../../src/simulators/simulated-disbursement';
import { SimulatorSwitches } from '../../src/simulators/simulator-switches.service';
import { Clock } from '../../src/common/clock';
import {
  bearer,
  bookingAct,
  type BookingRoute,
  createApplication,
  setNextCall,
  type StaffName,
  submitApplication,
  type TestApi,
} from './api';

/** An id shaped like one, that no application has. */
export const MISSING = '00000000-0000-4000-8000-000000000000';

/** Why a recommendation differs from the system's. */
const REASON = {
  reasonCode: 'RV-INCOME-VERIFIED',
  rationale: 'Six months of payslips show a steady income.',
};

/** A core banking service whose answer is changed on its way back. */
export class CoreThatChangesItsAnswer implements CoreBankingPort {
  /** The simulated core, set once the API has started. */
  real: CoreBankingPort | null = null;

  constructor(private readonly change: (account: LoanAccount) => LoanAccount) {}

  async openLoanAccount(request: OpenLoanAccountRequest): Promise<LoanAccount> {
    if (!this.real) throw new Error('The stand-in has no simulated core yet.');
    return this.change(await this.real.openLoanAccount(request));
  }
}

/** A disbursement service whose answer is changed on its way back. */
export class DisbursementThatChangesItsAnswer implements DisbursementPort {
  real: DisbursementPort | null = null;

  constructor(
    private readonly change: (
      receipt: DisbursementReceipt,
    ) => DisbursementReceipt,
  ) {}

  async release(request: ReleaseFundsRequest): Promise<DisbursementReceipt> {
    if (!this.real) {
      throw new Error('The stand-in has no simulated service yet.');
    }
    return this.change(await this.real.release(request));
  }
}

/** The simulated core, built for a stand-in to hand its calls to. */
export const simulatedCore = (app: TestApi): CoreBankingPort =>
  new SimulatedCoreBanking(app.get(DataSource), app.get(SimulatorSwitches));

/** The simulated disbursement service, built for a stand-in. */
export const simulatedDisbursement = (app: TestApi): DisbursementPort =>
  new SimulatedDisbursement(
    app.get(DataSource),
    app.get(SimulatorSwitches),
    app.get(Clock),
    app.get(ConfigService),
  );

/**
 * What the booking tests do over and over: bring an application to a
 * status, take a booking act as one of the seeded users, and look at what
 * is stored, in lending and at the two simulated services.
 *
 * The API, the sessions and the applicants exist only once a test file's
 * `beforeAll` has run, so they are passed as functions.
 */
export function bookingHelpers(world: {
  app: () => TestApi;
  tokens: () => Record<StaffName, string>;
  applicants: () => Record<string, ApplicantView>;
}) {
  const database = () => world.app().get(DataSource);
  const http = (on: TestApi = world.app()) => request(on.getHttpServer());

  const act = (
    id: string,
    route: BookingRoute,
    as: StaffName,
    body?: object,
    on: TestApi = world.app(),
  ) => bookingAct(on, world.tokens()[as], id, route, body);
  const submitBooking = (id: string, as: StaffName = 'marco', body?: object) =>
    act(id, 'booking', as, body);
  const check = (
    id: string,
    as: StaffName = 'ella',
    body?: object,
    on?: TestApi,
  ) => act(id, 'booking/check', as, body, on);
  const retry = (
    id: string,
    as: StaffName = 'ella',
    body?: object,
    on?: TestApi,
  ) => act(id, 'booking/retry', as, body, on);

  const open = (id: string, as: StaffName) =>
    http().get(`/api/applications/${id}`).set(bearer(world.tokens()[as]));
  const opened = async (id: string, as: StaffName) =>
    (await open(id, as).expect(200)).body as ApplicationView;
  const bookings = (as: StaffName) =>
    http().get('/api/bookings').set(bearer(world.tokens()[as]));
  const listed = async (as: StaffName) =>
    (await bookings(as).expect(200)).body as BookingItemView[];

  // ------------------------------------------------- applications to book

  /** A complete draft for a seeded applicant, with what is on file for them. */
  const draft = (name: string, amountCentavos: number, tenorMonths: number) => {
    const applicant = world.applicants()[name];
    return createApplication(world.app(), world.tokens().paolo, {
      applicantId: applicant.id,
      productCode: 'PL',
      requestedAmountCentavos: amountCentavos,
      requestedTenorMonths: tenorMonths,
      declaredMonthlyIncomeCentavos: applicant.monthlyIncomeCentavos,
      monthlyObligationsCentavos: applicant.monthlyObligationsCentavos,
      consentCreditBureau: true,
      consentDataProcessing: true,
      consentTerms: true,
    });
  };
  const submitted = async (
    name: string,
    amountCentavos: number,
    tenorMonths: number,
  ) =>
    submitApplication(
      world.app(),
      world.tokens().paolo,
      (await draft(name, amountCentavos, tenorMonths)).id,
    );
  const review = async (
    id: string,
    what: string,
    as: StaffName,
    body?: object,
  ) => {
    const sending = http()
      .post(`/api/applications/${id}/${what}`)
      .set(bearer(world.tokens()[as]));
    const response = await (body === undefined ? sending : sending.send(body));
    expect([what, response.status]).toEqual([what, 200]);
    return response.body as ApplicationView;
  };

  /** Maria Santos, approved automatically at ₱150,000.00 over 24 months, grade A. */
  const maria = () => submitted('Maria Santos', 15_000_000, 24);
  /** Joel Reyes, referred: 612, grade C. */
  const joelReferred = () => submitted('Joel Reyes', 20_000_000, 36);
  /** Joel Reyes, recommended by Paolo Tan for ₱120,000.00 over 36 months. */
  const joelRecommended = async () =>
    review((await joelReferred()).id, 'recommendation', 'paolo', {
      outcome: 'APPROVE',
      amountCentavos: 12_000_000,
      tenorMonths: 36,
      ...REASON,
    });
  /** Joel Reyes, approved by Rina Aquino at ₱120,000.00 over 36 months, grade C. */
  const joelApproved = async () =>
    review((await joelRecommended()).id, 'approve', 'rina');
  /** Ramon Cruz, declined on a sanctions match. */
  const ramon = () => submitted('Ramon Cruz', 5_000_000, 12);
  /** Nico Villareal, referred. */
  const nico = () => submitted('Nico Villareal', 25_000_000, 24);

  /** Submitted for booking by Marco Bautista, awaiting its check. */
  const pending = async (
    approved: Promise<ApplicationView> = maria(),
  ): Promise<ApplicationView> =>
    (await submitBooking((await approved).id).expect(200))
      .body as ApplicationView;
  /** Checked by Ella Reyes while a service was unavailable: the booking failed. */
  const failed = async (
    service: 'CORE_BANKING' | 'DISBURSEMENT' = 'CORE_BANKING',
    approved: Promise<ApplicationView> = maria(),
  ): Promise<ApplicationView> => {
    const application = await pending(approved);
    await setNextCall(world.app(), world.tokens().ella, service, 'OUTAGE');
    return (await check(application.id).expect(200)).body as ApplicationView;
  };
  /** Checked by Ella Reyes: the loan is booked. */
  const booked = async (
    approved: Promise<ApplicationView> = maria(),
  ): Promise<ApplicationView> =>
    (await check((await pending(approved)).id).expect(200))
      .body as ApplicationView;

  // ------------------------------------------------------ what is stored

  const one = async <T>(sql: string, parameters: unknown[] = []): Promise<T> =>
    (await database().query<T[]>(sql, parameters))[0];
  const statusOf = async (id: string) =>
    (
      await one<{ status: string }>(
        'SELECT status FROM applications WHERE id = $1',
        [id],
      )
    ).status;
  /** How many rows a lending table holds for an application, or in all. */
  const count = async (
    table:
      | 'bookings'
      | 'loan_accounts'
      | 'disbursements'
      | 'case_history'
      | 'repayment_instalments',
    applicationId?: string,
  ): Promise<number> => {
    if (table === 'repayment_instalments') {
      return (
        await one<{ count: number }>(
          `SELECT count(*)::int AS count FROM repayment_instalments i
           JOIN loan_accounts a ON a.id = i.loan_account_id` +
            (applicationId ? ' WHERE a.application_id = $1' : ''),
          applicationId ? [applicationId] : [],
        )
      ).count;
    }
    return (
      await one<{ count: number }>(
        `SELECT count(*)::int AS count FROM ${table}` +
          (applicationId ? ' WHERE application_id = $1' : ''),
        applicationId ? [applicationId] : [],
      )
    ).count;
  };
  /** How many accounts the simulated core holds, under a key or in all. */
  const coreAccounts = async (key?: string) =>
    (
      await one<{ count: number }>(
        'SELECT count(*)::int AS count FROM simulated_core_accounts' +
          (key ? ' WHERE idempotency_key = $1' : ''),
        key ? [key] : [],
      )
    ).count;
  /** How many times the simulated disbursement service has released funds. */
  const releases = async (key?: string) =>
    (
      await one<{ count: number }>(
        'SELECT count(*)::int AS count FROM simulated_disbursements' +
          (key ? ' WHERE idempotency_key = $1' : ''),
        key ? [key] : [],
      )
    ).count;
  /** Everything about a loan that lending holds for an application: nothing. */
  const expectNoLoan = async (id: string) => {
    expect([
      await count('loan_accounts', id),
      await count('repayment_instalments', id),
      await count('disbursements', id),
    ]).toEqual([0, 0, 0]);
  };

  const expectProblem = (
    response: request.Response,
    status: number,
    type: string,
  ): ProblemDetails => {
    expect([response.status, (response.body as ProblemDetails).type]).toEqual([
      status,
      type,
    ]);
    expect(response.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    return response.body as ProblemDetails;
  };

  return {
    http,
    act,
    submitBooking,
    check,
    retry,
    open,
    opened,
    bookings,
    listed,
    draft,
    submitted,
    review,
    maria,
    joelReferred,
    joelRecommended,
    joelApproved,
    ramon,
    nico,
    pending,
    failed,
    booked,
    one,
    statusOf,
    count,
    coreAccounts,
    releases,
    expectNoLoan,
    expectProblem,
  };
}
