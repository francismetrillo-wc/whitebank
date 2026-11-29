import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager, Not, QueryFailedError } from 'typeorm';
import type { AuthenticatedUser } from '../auth/staff';
import {
  isLoanOperations,
  visibleToLoanOperations,
} from '../booking/booking-rules';
import { BookingService } from '../booking/booking.service';
import { CaseHistoryService } from '../case-history/case-history.service';
import {
  type BorrowerApplicationView,
  toBorrowerView,
} from '../channel/borrower-view';
import type { ChannelApplicationDto } from '../channel/channel.dto';
import { diffFields } from '../case-history/field-changes';
import { Clock } from '../common/clock';
import { Edition } from '../config/edition';
import { DecisionService } from '../decisioning/decision.service';
import type { DecisionView } from '../decisioning/decision.views';
import { OfferService } from '../offers/offer.service';
import { StatementService } from '../statements/statement.service';
import type { DeclineDto, RecommendDto, ReturnDto } from '../review/review.dto';
import { ReviewService, toRecommendationView } from '../review/review.service';
import { ApplicantEntity } from './applicant.entity';
import {
  applySentValues,
  createdSummary,
  EDITABLE_FIELDS,
  editableValuesOf,
  formatReference,
  receivedSummary,
  SUBMITTED_SUMMARY,
  updatedSummary,
} from './application-history';
import { checkProductLimits, missingForSubmission } from './application-rules';
import type {
  CreateApplicationDto,
  UpdateApplicationDto,
} from './application.dto';
import { ApplicationEntity } from './application.entity';
import {
  type ApplicationSummaryView,
  type ApplicationView,
  assertMove,
  TERMS_VERSION,
} from './application.types';
import { toApplicationSummary, toApplicationView } from './application.views';
import {
  applicationIncomplete,
  applicationNotFound,
  customerNotFound,
  isWrongState,
  outsideProductLimits,
  safeRetryKeyReused,
  unknownApplicant,
  unknownCustomer,
  unknownProduct,
  wrongState,
} from './applications.problems';
import { ProductEntity } from './product.entity';

/** The one product of this release, which an application from the app is for. */
const PERSONAL_LOAN = 'PL';

/**
 * Whether an insert was refused because another application already has
 * its safe-retry key. PostgreSQL names the constraint that was broken.
 */
function isChannelKeyTaken(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driver = error.driverError as { code?: string; constraint?: string };
  return (
    driver.code === '23505' &&
    driver.constraint === 'applications_channel_key_is_unique'
  );
}

/** The list is not paged in this release. It returns the newest of these. */
const LIST_LIMIT = 200;

/**
 * Creates, changes, submits and reads applications.
 *
 * A change to an existing application (update, submit) follows one pattern,
 * inside one database transaction:
 *   1. read the application with a row lock, so a second request for the
 *      same application waits here;
 *   2. check its status and the lending rules against what was just read;
 *   3. write the change;
 *   4. write the case-history entry;
 *   5. commit.
 * Creating one has no row to lock yet: it checks the rules, inserts the
 * application and writes its first history entry, in one transaction.
 * In every case, if anything fails, including the history entry, nothing
 * is stored.
 */
@Injectable()
export class ApplicationsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly history: CaseHistoryService,
    private readonly decisions: DecisionService,
    private readonly review: ReviewService,
    private readonly booking: BookingService,
    private readonly clock: Clock,
    private readonly edition: Edition,
    private readonly offers: OfferService,
    private readonly statements: StatementService,
  ) {}

  /**
   * Edition 2.0: an application that has just been approved is offered to
   * its borrower, as part of the request that approved it (ADR-005 R2). It
   * does nothing for an application that is not approved, and never fails
   * the request: an offer that cannot be prepared is recorded as such.
   */
  private async offerIfApproved(id: string): Promise<void> {
    if (this.edition.hasBorrowerJourney) {
      await this.offers.prepareAfterApproval(id);
    }
  }

  async create(
    dto: CreateApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.dataSource.transaction(async (manager) => {
      const applicant = await manager.findOne(ApplicantEntity, {
        where: { id: dto.applicantId },
      });
      if (!applicant) throw unknownApplicant();

      const product = await manager.findOne(ProductEntity, {
        where: { code: dto.productCode },
      });
      if (!product) throw unknownProduct();

      const values = applySentValues(
        {
          requestedAmountCentavos: null,
          requestedTenorMonths: null,
          declaredMonthlyIncomeCentavos: null,
          monthlyObligationsCentavos: null,
          consentCreditBureau: false,
          consentDataProcessing: false,
          consentTerms: false,
        },
        dto,
      );
      const outsideLimits = checkProductLimits(product, values);
      if (outsideLimits.length > 0) throw outsideProductLimits(outsideLimits);

      const now = this.clock.now();
      const inserted = await manager.insert(ApplicationEntity, {
        ...values,
        reference: await this.nextReference(manager),
        applicantId: applicant.id,
        productId: product.id,
        status: 'DRAFT',
        createdByUserId: actor.id,
        createdAt: now,
        updatedAt: now,
      });
      const id = (inserted.identifiers[0] as { id: string }).id;

      await this.history.record(manager, {
        applicationId: id,
        action: 'APPLICATION_CREATED',
        actor,
        fromStatus: null,
        toStatus: 'DRAFT',
        summary: createdSummary(product.name, applicant.fullName, values),
        occurredAt: now,
      });

      return this.load(manager, id, actor);
    });
  }

  async update(
    id: string,
    dto: UpdateApplicationDto,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    return this.dataSource.transaction(async (manager) => {
      const application = await this.lock(manager, id);
      if (application.status !== 'DRAFT') {
        throw wrongState(
          'This application has been submitted and can no longer be changed.',
        );
      }

      const before = editableValuesOf(application);
      const after = applySentValues(before, dto);
      const changes = diffFields(EDITABLE_FIELDS, before, after);
      // A save that changes nothing writes nothing: no update, no entry.
      if (changes.length === 0) return this.load(manager, id, actor);

      const product = await manager.findOneByOrFail(ProductEntity, {
        id: application.productId,
      });
      const outsideLimits = checkProductLimits(product, after);
      if (outsideLimits.length > 0) throw outsideProductLimits(outsideLimits);

      const now = this.clock.now();
      await manager.update(ApplicationEntity, id, { ...after, updatedAt: now });
      await this.history.record(manager, {
        applicationId: id,
        action: 'APPLICATION_UPDATED',
        actor,
        fromStatus: 'DRAFT',
        toStatus: 'DRAFT',
        summary: updatedSummary(changes),
        changes,
        occurredAt: now,
      });

      return this.load(manager, id, actor);
    });
  }

  /**
   * Submits a complete draft and has it decided at once.
   *
   * These are two steps on purpose. The submission is stored first, in its
   * own transaction. The decision then asks the external services, which
   * must not happen inside a transaction, and stores itself in another. If
   * the decision cannot be made, the submission stands: the application is
   * left SUBMITTED and the decision can be run again.
   */
  async submit(id: string, actor: AuthenticatedUser): Promise<ApplicationView> {
    await this.markSubmitted(id, actor);
    try {
      await this.decisions.decide(id);
    } catch (error) {
      // The submission is stored. A "wrong state" here can only mean that
      // another request decided the application in the moment between the
      // two steps (someone ran the decision just then). This request asked
      // for the application to be submitted and decided, and it is both, so
      // it has not failed.
      if (!isWrongState(error)) throw error;
    }
    await this.offerIfApproved(id);
    return this.get(id, actor);
  }

  /**
   * Receives a complete application from the borrower's app, on a
   * customer's behalf (edition 2.0, ADR-005 R5, R9). It is checked by the
   * rules that check a staff member's draft and its submission, stored as
   * submitted, never as a draft, and then decided as a submission is.
   *
   * The safe-retry key makes a repeat harmless: a request whose key was
   * used before for the same customer is answered with the application
   * first made with it, and creates nothing, also when two arrive
   * together. A key used before for another customer is refused. Then the unique
   * constraint on the key lets one insert through and refuses the other,
   * which finds the first.
   */
  async receiveFromApp(
    dto: ChannelApplicationDto,
    key: string,
    channel: AuthenticatedUser,
  ): Promise<{ created: boolean; application: BorrowerApplicationView }> {
    const already = await this.findByChannelKey(key, dto.customerReference);
    if (already) return { created: false, application: already };

    let id: string;
    try {
      id = await this.dataSource.transaction(async (manager) => {
        const applicant = await manager.findOne(ApplicantEntity, {
          where: { coreCustomerReference: dto.customerReference },
        });
        if (!applicant) throw unknownCustomer();
        const product = await manager.findOneByOrFail(ProductEntity, {
          code: PERSONAL_LOAN,
        });

        const values = {
          requestedAmountCentavos: dto.requestedAmountCentavos,
          requestedTenorMonths: dto.requestedTenorMonths,
          declaredMonthlyIncomeCentavos: dto.declaredMonthlyIncomeCentavos,
          monthlyObligationsCentavos: dto.monthlyObligationsCentavos,
          consentCreditBureau: dto.consentCreditBureau,
          consentDataProcessing: dto.consentDataProcessing,
          consentTerms: dto.consentTerms,
        };
        // In the order a staff member meets them: the limits when the
        // values are saved, then what a submission still lacks.
        const outsideLimits = checkProductLimits(product, values);
        if (outsideLimits.length > 0) throw outsideProductLimits(outsideLimits);
        const missing = missingForSubmission(values);
        if (missing.length > 0) throw applicationIncomplete(missing);

        const now = this.clock.now();
        const inserted = await manager.insert(ApplicationEntity, {
          ...values,
          reference: await this.nextReference(manager),
          applicantId: applicant.id,
          productId: product.id,
          status: 'SUBMITTED',
          channel: 'WHITEBANK_APP',
          channelIdempotencyKey: key,
          createdByUserId: channel.id,
          createdAt: now,
          updatedAt: now,
          submittedByUserId: channel.id,
          submittedAt: now,
          termsVersion: TERMS_VERSION,
        });
        const made = (inserted.identifiers[0] as { id: string }).id;
        await this.history.record(manager, {
          applicationId: made,
          action: 'APPLICATION_RECEIVED',
          actor: channel,
          fromStatus: null,
          toStatus: 'SUBMITTED',
          summary: receivedSummary(
            channel.fullName,
            applicant.fullName,
            values,
          ),
          occurredAt: now,
        });
        return made;
      });
    } catch (error) {
      // Another request with the same key stored its application first.
      // This one made nothing, and answers with that application.
      if (!isChannelKeyTaken(error)) throw error;
      const first = await this.findByChannelKey(key, dto.customerReference);
      if (!first) throw error;
      return { created: false, application: first };
    }

    try {
      await this.decisions.decide(id);
    } catch (error) {
      // As for a submission: the application is stored, and a "wrong
      // state" can only mean another request decided it meanwhile.
      if (!isWrongState(error)) throw error;
    }
    await this.offerIfApproved(id);
    return { created: true, application: await this.borrowerView(id) };
  }

  /**
   * A customer's applications as the borrower's app is told of them: from
   * every channel, newest first, drafts left out.
   */
  async listForCustomer(
    customerReference: string,
  ): Promise<BorrowerApplicationView[]> {
    const manager = this.dataSource.manager;
    const applicant = await manager.findOne(ApplicantEntity, {
      where: { coreCustomerReference: customerReference },
    });
    if (!applicant) throw customerNotFound();
    const applications = await manager.find(ApplicationEntity, {
      where: { applicantId: applicant.id, status: Not('DRAFT') },
      order: { createdAt: 'DESC', reference: 'DESC' },
      take: LIST_LIMIT,
    });
    const ids = applications.map((application) => application.id);
    const offers = await this.offers.offersOf(manager, ids);
    const loans = await this.booking.borrowerLoansOf(manager, ids);
    const statements = await this.statements.requestsOf(manager, ids);
    return applications.map((application) =>
      toBorrowerView(
        application,
        offers.get(application.id) ?? null,
        loans.get(application.id) ?? null,
        statements.get(application.id) ?? null,
      ),
    );
  }

  /**
   * The application first made with a safe-retry key, for the customer the
   * key was used for. A key belongs to one customer: used again for
   * another, it is refused, and nothing of the first customer's
   * application is told.
   */
  private async findByChannelKey(
    key: string,
    customerReference: string,
  ): Promise<BorrowerApplicationView | null> {
    const application = await this.dataSource.manager.findOne(
      ApplicationEntity,
      {
        where: { channelIdempotencyKey: key },
        relations: { applicant: true },
      },
    );
    if (!application) return null;
    if (application.applicant.coreCustomerReference !== customerReference) {
      throw safeRetryKeyReused();
    }
    return this.borrowerView(application.id);
  }

  private async borrowerView(id: string): Promise<BorrowerApplicationView> {
    const manager = this.dataSource.manager;
    const application = await manager.findOneByOrFail(ApplicationEntity, {
      id,
    });
    return toBorrowerView(
      application,
      await this.offers.offerOf(manager, id),
      (await this.booking.borrowerLoansOf(manager, [id])).get(id) ?? null,
      await this.statements.requestOf(manager, id),
    );
  }

  /**
   * Edition 2.0. A loan officer asks a referred applicant for the last
   * three months of bank statements. Answered with the application.
   */
  async requestStatements(
    id: string,
    officer: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.statements.request(id, officer);
    return this.get(id, officer);
  }

  /**
   * Edition 2.0. The borrower's app reports that a customer's statements
   * are given. Lending has them analysed by the customer profile service.
   * Answered with the borrower's view.
   */
  async receiveStatements(
    id: string,
    customerReference: string,
    channel: AuthenticatedUser,
  ): Promise<BorrowerApplicationView> {
    await this.statements.receive(id, customerReference, channel);
    return this.borrowerView(id);
  }

  /**
   * Edition 2.0. A loan officer runs again a statement analysis that was
   * not available. Answered with the application.
   */
  async runStatementAnalysis(
    id: string,
    officer: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.statements.runAnalysis(id, officer);
    return this.get(id, officer);
  }

  /**
   * Edition 2.0. A loan operations user asks for the offer of an approved
   * application that has none. Answered with the application, prepared or
   * not.
   */
  async prepareOffer(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.offers.requestPreparation(id, actor);
    return this.get(id, actor);
  }

  /**
   * Edition 2.0. The borrower's app reports that the borrower accepted the
   * offer and signed. Lending asks the e-signature service before it
   * records anything. Answered with the borrower's view.
   */
  async acceptOffer(
    id: string,
    channel: AuthenticatedUser,
  ): Promise<BorrowerApplicationView> {
    await this.offers.accept(id, channel);
    return this.borrowerView(id);
  }

  /**
   * Runs the decision for an application whose decision did not run, or
   * whose latest decision was a referral made without a service. The
   * decision service refuses anything else.
   */
  async runDecision(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.decisions.decide(id, actor);
    await this.offerIfApproved(id);
    return this.get(id, actor);
  }

  // The review of a referral. Each act is the review service's; what comes
  // back is the application as the actor may now see it.

  async recommend(
    id: string,
    dto: RecommendDto,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.review.recommend(id, dto, actor);
    return this.get(id, actor);
  }

  async approve(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.review.approve(id, actor);
    await this.offerIfApproved(id);
    return this.get(id, actor);
  }

  async decline(
    id: string,
    dto: DeclineDto,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.review.decline(id, dto, actor);
    return this.get(id, actor);
  }

  async returnToOfficer(
    id: string,
    dto: ReturnDto,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.review.returnToOfficer(id, dto, actor);
    return this.get(id, actor);
  }

  async escalate(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.review.escalate(id, actor);
    return this.get(id, actor);
  }

  // The booking of an approved application. Each act is the booking
  // service's; what comes back is the application as the actor may now
  // see it, whether the loan was booked or the booking failed.

  async submitBooking(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.booking.submit(id, actor);
    return this.get(id, actor);
  }

  async checkBooking(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.booking.check(id, actor);
    return this.get(id, actor);
  }

  async retryBooking(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<ApplicationView> {
    await this.booking.retry(id, actor);
    return this.get(id, actor);
  }

  /** Every decision made for an application, oldest first. */
  async listDecisions(id: string): Promise<DecisionView[]> {
    const manager = this.dataSource.manager;
    const exists = await manager.existsBy(ApplicationEntity, { id });
    if (!exists) throw applicationNotFound();
    return this.decisions.listFor(manager, id);
  }

  private async markSubmitted(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const application = await this.lock(manager, id);
      if (application.status !== 'DRAFT') {
        throw wrongState('This application has already been submitted.');
      }

      const missing = missingForSubmission(application);
      if (missing.length > 0) throw applicationIncomplete(missing);

      // The limits in force now, not the ones in force when it was saved.
      const product = await manager.findOneByOrFail(ProductEntity, {
        id: application.productId,
      });
      const outsideLimits = checkProductLimits(product, application);
      if (outsideLimits.length > 0) throw outsideProductLimits(outsideLimits);

      const now = this.clock.now();
      assertMove(application.status, 'SUBMITTED');
      await manager.update(ApplicationEntity, id, {
        status: 'SUBMITTED',
        submittedByUserId: actor.id,
        submittedAt: now,
        termsVersion: TERMS_VERSION,
        updatedAt: now,
      });
      await this.history.record(manager, {
        applicationId: id,
        action: 'APPLICATION_SUBMITTED',
        actor,
        fromStatus: 'DRAFT',
        toStatus: 'SUBMITTED',
        summary: SUBMITTED_SUMMARY,
        occurredAt: now,
      });
    });
  }

  async list(): Promise<ApplicationSummaryView[]> {
    const applications = await this.dataSource.manager.find(ApplicationEntity, {
      relations: { applicant: true, product: true },
      // References are issued in order, so they settle a tie on the time.
      order: { createdAt: 'DESC', reference: 'DESC' },
      take: LIST_LIMIT,
    });
    return applications.map((application) =>
      toApplicationSummary(application, this.edition.hasBorrowerJourney),
    );
  }

  /**
   * One application as of one moment. The application, its history and its
   * decisions are several reads; in a REPEATABLE READ transaction they all
   * see the same state, so a response never pairs a status from before a
   * change with records from after it.
   */
  get(id: string, viewer: AuthenticatedUser): Promise<ApplicationView> {
    return this.dataSource.transaction('REPEATABLE READ', (manager) =>
      this.load(manager, id, viewer),
    );
  }

  /**
   * Reads the application and locks its row until the transaction ends
   * (SELECT ... FOR UPDATE). Two requests changing the same application
   * therefore run one after the other, and the second sees what the first
   * did. TypeORM refuses this call outside a transaction.
   */
  private async lock(
    manager: EntityManager,
    id: string,
  ): Promise<ApplicationEntity> {
    const application = await manager.findOne(ApplicationEntity, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!application) throw applicationNotFound();
    return application;
  }

  /**
   * The application as one user may see it, with what that user may do.
   *
   * A loan officer sees every application. An approver sees one only once
   * it has a recommendation, and loan operations only once it is approved;
   * before that it is answered as not found, the same as an id that does
   * not exist, so the answer does not say whether there is such an
   * application (ADR-002 R6).
   */
  private async load(
    manager: EntityManager,
    id: string,
    viewer: AuthenticatedUser,
  ): Promise<ApplicationView> {
    const application = await manager.findOne(ApplicationEntity, {
      where: { id },
      relations: {
        applicant: true,
        product: true,
        createdBy: true,
        submittedBy: true,
      },
    });
    if (!application) throw applicationNotFound();

    const recommendation = await this.review.latestFor(manager, id);
    if (viewer.role === 'APPROVER' && !recommendation) {
      throw applicationNotFound();
    }
    if (
      isLoanOperations(viewer.role) &&
      !visibleToLoanOperations(
        application.status,
        this.edition.hasBorrowerJourney,
      )
    ) {
      throw applicationNotFound();
    }

    const decisions = await this.decisions.listFor(manager, id);
    return toApplicationView(application, {
      journey: this.edition.hasBorrowerJourney,
      offerParts: this.edition.hasBorrowerJourney
        ? await this.offers.partsFor(manager, viewer, application)
        : undefined,
      statementParts: this.edition.hasBorrowerJourney
        ? await this.statements.partsFor(
            manager,
            viewer,
            application,
            decisions.at(-1)?.complete === true,
          )
        : undefined,
      history: await this.history.listFor(manager, id),
      decisions,
      canRunDecision: await this.decisions.mayDecide(manager, application),
      recommendation: recommendation
        ? toRecommendationView(recommendation)
        : null,
      // Recommendations are numbered from 1 with no gaps.
      recommendationCount: recommendation?.sequence ?? 0,
      review: this.review.stateFor(
        viewer,
        application,
        decisions.at(-1)?.complete === true,
        recommendation,
      ),
      ...(await this.booking.partsFor(manager, application, viewer)),
    });
  }

  private async nextReference(manager: EntityManager): Promise<string> {
    const rows = await manager.query<{ value: string }[]>(
      `SELECT nextval('application_reference_seq') AS value`,
    );
    return formatReference(Number(rows[0].value));
  }
}
