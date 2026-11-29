import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationView,
} from '../src/applications/application.types';
import { CaseHistoryService } from '../src/case-history/case-history.service';
import type { HistoryEntryView } from '../src/case-history/case-history.types';
import type { ProblemDetails } from '../src/common/problem-details';
import {
  bearer,
  clearLendingData,
  createApplication,
  readApplication,
  seededApplicants,
  signIn,
  signInEveryone,
  type StaffName,
  startApi,
  type TestApi,
  TestClock,
} from './support/api';

/** A history store that is down: reading works, writing fails. */
class FailingCaseHistoryService extends CaseHistoryService {
  record(): Promise<void> {
    return Promise.reject(new Error('The history store is unavailable.'));
  }
}

/** Spec: openspec/specs/case-history/spec.md */
describe('Case history (HTTP, real PostgreSQL)', () => {
  const now = new Date('2026-12-01T02:00:00.000Z');
  const clock = new TestClock(now);
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let applicants: Record<string, ApplicantView>;

  beforeAll(async () => {
    app = await startApi({ clock });
    database = app.get(DataSource);
    tokens = await signInEveryone(app);
    applicants = await seededApplicants(app, tokens.paolo);
  });

  beforeEach(async () => {
    clock.set(now);
    await clearLendingData(app);
  });

  afterAll(async () => {
    await clearLendingData(app);
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const patch = (id: string, body: object, as: StaffName = 'paolo') =>
    http().patch(`/api/applications/${id}`).set(bearer(tokens[as])).send(body);
  const submit = (id: string, as: StaffName = 'paolo') =>
    http().post(`/api/applications/${id}/submit`).set(bearer(tokens[as]));
  const historyOf = async (id: string): Promise<HistoryEntryView[]> =>
    (await readApplication(app, tokens.paolo, id)).history;

  const mariaComplete = () => ({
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
  const mariaDraft = (): Promise<ApplicationView> =>
    createApplication(app, tokens.paolo, mariaComplete());

  describe('every change is recorded', () => {
    it('records the creation: who, what, the status after, and when', async () => {
      const application = await mariaDraft();

      expect(application.history).toEqual<HistoryEntryView[]>([
        {
          sequence: expect.any(Number) as number,
          action: 'APPLICATION_CREATED',
          actor: {
            id: expect.any(String) as string,
            name: 'Paolo Tan',
            role: 'LOAN_OFFICER',
          },
          fromStatus: null,
          toStatus: 'DRAFT',
          summary:
            'Created a Personal Loan application for Maria Santos: ₱150,000.00 over 24 months',
          changes: [],
          simulated: false,
          occurredAt: now.toISOString(),
        },
      ]);
    });

    it('records a change with each old and new value, and nothing else', async () => {
      const application = await mariaDraft();
      clock.set(new Date('2026-12-01T02:10:00.000Z'));

      await patch(application.id, {
        requestedAmountCentavos: 20_000_000,
        requestedTenorMonths: 36,
        // Sent, but the same as before: not a change.
        declaredMonthlyIncomeCentavos: 7_800_000,
      }).expect(200);

      const history = await historyOf(application.id);
      expect(history).toHaveLength(2);
      expect(history[1]).toMatchObject({
        action: 'APPLICATION_UPDATED',
        actor: { name: 'Paolo Tan', role: 'LOAN_OFFICER' },
        fromStatus: 'DRAFT',
        toStatus: 'DRAFT',
        summary:
          'Changed the amount from ₱150,000.00 to ₱200,000.00; the tenor from 24 months to 36 months',
        changes: [
          {
            field: 'requestedAmountCentavos',
            before: 15_000_000,
            after: 20_000_000,
          },
          { field: 'requestedTenorMonths', before: 24, after: 36 },
        ],
        occurredAt: '2026-12-01T02:10:00.000Z',
      });
    });

    it('records nothing for a save that changes nothing', async () => {
      const application = await mariaDraft();
      clock.set(new Date('2026-12-01T02:10:00.000Z'));

      const response = await patch(application.id, {
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
      }).expect(200);

      expect((response.body as ApplicationView).history).toHaveLength(1);
      // Not even the time of the last change moves.
      expect((response.body as ApplicationView).updatedAt).toBe(
        now.toISOString(),
      );
    });

    it('records the submission, with the consents and the terms version', async () => {
      const application = await mariaDraft();
      clock.set(new Date('2026-12-01T02:30:00.000Z'));

      await submit(application.id).expect(200);

      const history = await historyOf(application.id);
      // The submission, and then the decision that follows it at once.
      expect(history).toHaveLength(3);
      expect(history[1]).toMatchObject({
        action: 'APPLICATION_SUBMITTED',
        actor: { name: 'Paolo Tan', role: 'LOAN_OFFICER' },
        fromStatus: 'DRAFT',
        toStatus: 'SUBMITTED',
        summary:
          'Submitted the application. Consent recorded for the credit bureau check, data processing, and terms and conditions version 3.2.',
        changes: [],
        occurredAt: '2026-12-01T02:30:00.000Z',
      });
    });

    it('returns the entries in the order they happened, each numbered higher than the last', async () => {
      const application = await mariaDraft();
      await patch(application.id, { requestedTenorMonths: 12 }).expect(200);
      await submit(application.id).expect(200);

      const history = await historyOf(application.id);

      expect(history.map((entry) => entry.action)).toEqual([
        'APPLICATION_CREATED',
        'APPLICATION_UPDATED',
        'APPLICATION_SUBMITTED',
        'DECISION_MADE',
      ]);
      for (let index = 1; index < history.length; index++) {
        expect(history[index].sequence).toBeGreaterThan(
          history[index - 1].sequence,
        );
      }
    });
  });

  it('records nothing for a request that is refused', async () => {
    const application = await createApplication(app, tokens.paolo, {
      applicantId: applicants['Joel Reyes'].id,
      productCode: 'PL',
    });

    const refusals = [
      // Outside the product's limits.
      await patch(application.id, { requestedAmountCentavos: 50_000_001 }),
      // Incomplete.
      await submit(application.id),
      // Not a loan officer.
      await submit(application.id, 'marco'),
    ];

    expect(refusals.map((response) => response.status)).toEqual([
      422, 422, 403,
    ]);
    expect(await historyOf(application.id)).toHaveLength(1);
  });

  it('does not make the change when its history entry cannot be stored', async () => {
    const application = await mariaDraft();

    // A second copy of the API, on the same database, whose history store is down.
    const broken = await startApi({
      clock,
      overrides: [
        { provide: CaseHistoryService, useClass: FailingCaseHistoryService },
      ],
    });
    try {
      const { token } = await signIn(broken, 'paolo.tan');

      const response = await request(broken.getHttpServer())
        .post(`/api/applications/${application.id}/submit`)
        .set(bearer(token));

      // A server failure, not a refusal: the caller did nothing wrong.
      expect(response.status).toBe(500);
      expect(response.body as ProblemDetails).toMatchObject({
        type: 'about:blank',
        status: 500,
      });
      expect(JSON.stringify(response.body)).not.toContain('history store');
    } finally {
      await broken.close();
    }

    // The status change had already been written inside the transaction
    // when the entry failed. It was rolled back with it.
    const stored = await readApplication(app, tokens.paolo, application.id);
    expect(stored.status).toBe('DRAFT');
    expect(stored.submittedAt).toBeNull();
    expect(stored.history).toHaveLength(1);
  });

  describe('history is permanent', () => {
    const entryOf = async (applicationId: string) =>
      (
        await database.query<{ id: string; summary: string }[]>(
          'SELECT id, summary FROM case_history WHERE application_id = $1',
          [applicationId],
        )
      )[0];

    it('refuses a change to an entry made directly on the stored data', async () => {
      const application = await mariaDraft();
      const before = await entryOf(application.id);

      await expect(
        database.query(
          `UPDATE case_history SET summary = 'Nothing happened' WHERE id = $1`,
          [before.id],
        ),
      ).rejects.toThrow(/append-only/);

      expect(await entryOf(application.id)).toEqual(before);
    });

    it('refuses the removal of an entry made directly on the stored data', async () => {
      const application = await mariaDraft();
      const before = await entryOf(application.id);

      await expect(
        database.query('DELETE FROM case_history WHERE id = $1', [before.id]),
      ).rejects.toThrow(/append-only/);

      expect(await entryOf(application.id)).toEqual(before);
    });

    it.each([
      ['on its own', 'TRUNCATE case_history'],
      [
        'together with the applications',
        // Every table that refers to an application is named; the history
        // comes first, so its own guard is the one that answers.
        'TRUNCATE case_history, recommendations, decision_records, disbursements, repayment_instalments, loan_accounts, bookings, offers, applications, statement_requests',
      ],
      [
        'by emptying the applications it belongs to',
        'TRUNCATE applications CASCADE',
      ],
    ])('refuses to be emptied %s', async (_label, statement) => {
      const application = await mariaDraft();
      const before = await entryOf(application.id);

      await expect(database.query(statement)).rejects.toThrow(/append-only/);

      expect(await entryOf(application.id)).toEqual(before);
    });

    it('offers no route that changes or removes an entry', async () => {
      const application = await mariaDraft();
      const base = `/api/applications/${application.id}/history`;

      for (const method of ['put', 'patch', 'delete'] as const) {
        const response = await http()
          [method](base)
          .set(bearer(tokens.paolo))
          .send({});
        expect(response.status).toBe(404);
      }
      expect(await historyOf(application.id)).toHaveLength(1);
    });
  });
});
