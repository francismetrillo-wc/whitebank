import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CUSTOMER_PROFILE_PORT,
  type CustomerProfile,
  type CustomerProfilePort,
  type Envelope,
  ESIGNATURE_PORT,
  type ESignaturePort,
  LOAN_QUOTE_PORT,
  type LoanQuote,
  type LoanQuotePort,
} from '@whitebank/contracts';
import { DataSource, type EntityManager } from 'typeorm';
import { ApplicationEntity } from '../applications/application.entity';
import { assertMoveInEditionTwo } from '../applications/application.types';
import {
  applicationNotFound,
  wrongState,
} from '../applications/applications.problems';
import type { AuthenticatedUser } from '../auth/staff';
import {
  CaseHistoryService,
  SYSTEM_ACTOR,
} from '../case-history/case-history.service';
import { CaseHistoryEntryEntity } from '../case-history/case-history-entry.entity';
import { askProvider, type ProviderAnswer } from '../common/ask-provider';
import { formatCentavos } from '../common/centavos';
import { Clock } from '../common/clock';
import { formatRateBp } from '../common/rates';
import type { EnvironmentVariables } from '../config/env.validation';
import { DecisionRecordEntity } from '../decisioning/decision-record.entity';
import { OfferEntity } from './offer.entity';
import {
  acceptanceStep,
  accountEnding,
  allMet,
  APPROVED_STATUSES,
  asQuote,
  canPrepareOffer,
  CHECKLIST_PASSED_SUMMARY,
  type ChecklistLine,
  checklistOf,
  isReference,
  notPreparedSummary,
  type PreparationFailure,
  prepareRefusal,
  quoteDisagreement,
  readSignature,
  SIGNED_STATUSES,
} from './offer-rules';
import { documentsOf, type OfferParts, toOfferView } from './offer.views';
import { agreementNotSigned, serviceUnavailable } from './offers.problems';

/** What was gathered from the three services for an offer. */
interface Gathered {
  quote: LoanQuote;
  profile: CustomerProfile & { account: { accountReference: string } };
  envelope: Envelope;
}

/**
 * The offer made to the borrower for an approved application, its
 * acceptance, and the pre-booking checklist. Edition 2.0 only: the callers
 * ask the edition before they call (ADR-005 R2).
 *
 * Every act follows the pattern the decision and the booking follow
 * (ADR-003 R6, ADR-004 R4): look first, without a lock, and refuse what
 * plainly cannot proceed; ask the outside services with no transaction
 * open; then, in one transaction, lock the application, look again, and
 * store everything or nothing, with its history entry.
 */
@Injectable()
export class OfferService {
  private readonly logger = new Logger(OfferService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly history: CaseHistoryService,
    private readonly clock: Clock,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    @Inject(LOAN_QUOTE_PORT) private readonly core: LoanQuotePort,
    @Inject(CUSTOMER_PROFILE_PORT)
    private readonly customerProfile: CustomerProfilePort,
    @Inject(ESIGNATURE_PORT) private readonly eSignature: ESignaturePort,
  ) {}

  // ------------------------------------------------------------ preparing

  /**
   * Prepares the offer of an application that has just been approved, as
   * part of the request that approved it. It never fails that request: a
   * service that does not answer, or a customer with no account, leaves
   * the application approved with no offer and an entry saying why, and
   * the offer can be asked for again.
   */
  async prepareAfterApproval(applicationId: string): Promise<void> {
    try {
      await this.prepare(applicationId, null);
    } catch (error) {
      // The approval is stored. Whatever went wrong here is this step's,
      // and must not turn an approval into a failed request.
      this.logger.error(
        `The offer for an approved application could not be prepared (${error instanceof Error ? error.name : typeof error}).`,
      );
    }
  }

  /**
   * A loan operations user asks for the offer of an approved application
   * that has none. Refused when there is no such application for them, or
   * it already has an offer. Answered, prepared or not.
   */
  async requestPreparation(
    applicationId: string,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.prepare(applicationId, actor);
  }

  private async prepare(
    applicationId: string,
    requestedBy: AuthenticatedUser | null,
  ): Promise<void> {
    // The first look, without a lock.
    const manager = this.dataSource.manager;
    const seen = await manager.findOne(ApplicationEntity, {
      where: { id: applicationId },
      relations: { applicant: true },
    });
    const seenOffer = await this.offerOf(manager, applicationId);
    const refusal = prepareRefusal(seen, seenOffer !== null);
    if (refusal !== null) {
      // Asked for by a person: refused. Following an approval: there is
      // simply nothing to do.
      if (requestedBy) this.refusePreparation(refusal);
      return;
    }
    const application = seen!;
    if (
      application.approvedAmountCentavos === null ||
      application.approvedTenorMonths === null ||
      application.approvedMonthlyRateBp === null
    ) {
      // An approved application always carries its approved terms; the
      // database refuses one that does not.
      throw new Error(`Application ${application.id} has no approved terms.`);
    }
    const terms = {
      amountCentavos: application.approvedAmountCentavos,
      tenorMonths: application.approvedTenorMonths,
      monthlyRateBp: application.approvedMonthlyRateBp,
    };

    // The services, with no transaction open.
    const gathered = await this.gather(application, terms);

    await this.dataSource.transaction(async (transaction) => {
      const locked = await transaction.findOne(ApplicationEntity, {
        where: { id: applicationId },
        lock: { mode: 'pessimistic_write' },
      });
      const offerNow = await this.offerOf(transaction, applicationId);
      const refusalNow = prepareRefusal(locked, offerNow !== null);
      if (refusalNow !== null) {
        // Another request prepared the offer meanwhile, or the application
        // moved on.
        if (requestedBy) this.refusePreparation(refusalNow);
        return;
      }
      const status = locked!.status;
      const now = this.clock.now();

      if (requestedBy) {
        await this.history.record(transaction, {
          applicationId,
          action: 'OFFER_PREPARATION_REQUESTED',
          actor: requestedBy,
          fromStatus: status,
          toStatus: status,
          summary: 'Asked for the offer to be prepared.',
          occurredAt: now,
        });
      }

      if ('failure' in gathered) {
        await this.history.record(transaction, {
          applicationId,
          action: 'OFFER_NOT_PREPARED',
          actor: SYSTEM_ACTOR,
          fromStatus: status,
          toStatus: status,
          summary: notPreparedSummary(gathered.failure),
          simulated: true,
          occurredAt: now,
        });
        return;
      }

      const { quote, profile, envelope } = gathered;
      await transaction.insert(OfferEntity, {
        applicationId,
        idempotencyKey: offerKey(applicationId),
        ...terms,
        interestCentavos: quote.interestCentavos,
        totalRepayableCentavos: quote.totalRepayableCentavos,
        instalments: quote.instalments,
        regularInstalmentCentavos: quote.regularInstalmentCentavos,
        lastInstalmentCentavos: quote.lastInstalmentCentavos,
        quoteProvider: quote.provider.provider,
        quoteMode: quote.provider.mode,
        receivingAccountReference: profile.account.accountReference,
        accountProvider: profile.provider.provider,
        accountMode: profile.provider.mode,
        envelopeReference: envelope.envelopeReference,
        signerReference: profile.customerReference,
        signerName: application.applicant.fullName,
        signatureProvider: envelope.provider.provider,
        signatureMode: envelope.provider.mode,
        preparedAt: now,
      });
      await transaction.update(ApplicationEntity, applicationId, {
        updatedAt: now,
      });
      await this.history.record(transaction, {
        applicationId,
        action: 'OFFER_PREPARED',
        actor: SYSTEM_ACTOR,
        fromStatus: status,
        toStatus: status,
        summary: `Offer prepared: ${formatCentavos(terms.amountCentavos)} over ${terms.tenorMonths} months at ${formatRateBp(terms.monthlyRateBp)} a month, ${formatCentavos(quote.totalRepayableCentavos)} to repay in ${quote.instalments} instalments. Agreement ${envelope.envelopeReference} sent for signature. Funds to the account ending ${accountEnding(profile.account.accountReference)}.`,
        simulated: true,
        occurredAt: now,
      });
    });
  }

  /**
   * Asks the core for the cost and the customer profile service for the
   * receiving account, together; and, only with both in hand, the
   * e-signature service to prepare the agreement. The first thing that
   * cannot be had is the reason no offer is made.
   */
  private async gather(
    application: ApplicationEntity,
    terms: {
      amountCentavos: number;
      tenorMonths: number;
      monthlyRateBp: number;
    },
  ): Promise<Gathered | { failure: PreparationFailure }> {
    const customerReference = application.applicant.coreCustomerReference;
    const [quoted, profiled] = await Promise.all([
      this.ask('core banking service', () =>
        this.core.quoteLoan({
          principalCentavos: terms.amountCentavos,
          tenorMonths: terms.tenorMonths,
          monthlyRateBp: terms.monthlyRateBp,
        }),
      ),
      this.ask('customer profile service', () => {
        if (!customerReference) {
          throw new Error('The applicant has no core customer reference.');
        }
        return this.customerProfile.getProfile(customerReference);
      }),
    ]);
    if (quoted.status === 'UNAVAILABLE') {
      return {
        failure: {
          kind: 'NO_ANSWER',
          service: 'CORE_BANKING',
          reason: quoted.reason,
        },
      };
    }
    const disagreement = quoteDisagreement(quoted.answer, terms);
    if (disagreement !== null) {
      this.logger.error(
        `The core's quote cannot be used for an offer: ${disagreement}.`,
      );
      return { failure: { kind: 'UNUSABLE', service: 'CORE_BANKING' } };
    }
    if (profiled.status === 'UNAVAILABLE') {
      return {
        failure: {
          kind: 'NO_ANSWER',
          service: 'CUSTOMER_PROFILE',
          reason: profiled.reason,
        },
      };
    }
    const profile = profiled.answer;
    if (profile.account === null) return { failure: { kind: 'NO_ACCOUNT' } };
    const account = profile.account;

    // One key for the application's agreement, the same on every attempt:
    // preparing again returns the envelope first prepared.
    const prepared = await this.ask('e-signature service', () =>
      this.eSignature.prepare({
        idempotencyKey: offerKey(application.id),
        applicationReference: application.reference,
        signerReference: profile.customerReference,
        signerName: application.applicant.fullName,
      }),
    );
    if (prepared.status === 'UNAVAILABLE') {
      return {
        failure: {
          kind: 'NO_ANSWER',
          service: 'E_SIGNATURE',
          reason: prepared.reason,
        },
      };
    }
    const envelope = prepared.answer;
    if (
      !isReference(envelope.envelopeReference) ||
      envelope.signerReference !== profile.customerReference
    ) {
      return { failure: { kind: 'UNUSABLE', service: 'E_SIGNATURE' } };
    }
    return {
      quote: asQuote(quoted.answer),
      profile: { ...profile, account },
      envelope,
    };
  }

  private refusePreparation(refusal: 'NOT_FOUND' | 'WRONG_STATE'): never {
    if (refusal === 'NOT_FOUND') throw applicationNotFound();
    throw wrongState(
      'This application already has an offer, or is past the point of one.',
    );
  }

  // ------------------------------------------------------------ accepting

  /**
   * The borrower accepts the offer and has signed, as the app's backend
   * reports it. Lending does not take that on its word (ADR-005 R9): it
   * asks the e-signature service, and records the acceptance only when
   * that service says the agreement is signed by the application's
   * customer. An offer accepted before is left as it is, so a repeat is
   * safe.
   */
  async accept(
    applicationId: string,
    channel: AuthenticatedUser,
  ): Promise<void> {
    const manager = this.dataSource.manager;
    const seen = await manager.findOne(ApplicationEntity, {
      where: { id: applicationId },
    });
    const seenOffer = await this.offerOf(manager, applicationId);
    const step = acceptanceStep(seen, seenOffer);
    if (step === 'ALREADY_ACCEPTED') return;
    this.refuseAcceptance(step);
    const offer = seenOffer!;

    // The e-signature service, with no transaction open.
    const asked = await this.ask('e-signature service', () =>
      this.eSignature.getEnvelope(offer.envelopeReference),
    );
    if (asked.status === 'UNAVAILABLE') {
      throw serviceUnavailable('e-signature service');
    }
    const reading = readSignature(asked.answer, offer);
    if (reading.state === 'UNUSABLE') {
      throw serviceUnavailable('e-signature service');
    }
    if (reading.state === 'NOT_SIGNED') throw agreementNotSigned();

    await this.dataSource.transaction(async (transaction) => {
      const application = await transaction.findOne(ApplicationEntity, {
        where: { id: applicationId },
        lock: { mode: 'pessimistic_write' },
      });
      const offerNow = await this.offerOf(transaction, applicationId);
      const stepNow = acceptanceStep(application, offerNow);
      // Another request recorded the acceptance meanwhile: this one asked
      // for the offer to be accepted, and it is.
      if (stepNow === 'ALREADY_ACCEPTED') return;
      this.refuseAcceptance(stepNow);

      const now = this.clock.now();
      const accepted = {
        receivingAccountReference: offerNow!.receivingAccountReference,
        acceptedAt: now,
        signedAt: new Date(reading.signedAt),
        signatureReference: reading.signatureReference,
      };
      const lines = checklistOf(
        await this.approvalOf(transaction, application!),
        accepted,
      );
      if (!allMet(lines)) {
        // Cannot be, for an approved application with an accepted, signed
        // offer that names an account. If it ever is, nothing is stored.
        throw new Error('The checklist of a signed offer is not passed.');
      }
      await transaction.update(OfferEntity, offerNow!.id, {
        acceptedAt: accepted.acceptedAt,
        signedAt: accepted.signedAt,
        signatureReference: accepted.signatureReference,
        checklist: { evaluatedAt: now.toISOString(), lines },
      });
      assertMoveInEditionTwo(application!.status, 'READY_FOR_BOOKING');
      await transaction.update(ApplicationEntity, applicationId, {
        status: 'READY_FOR_BOOKING',
        updatedAt: now,
      });
      await this.history.record(transaction, {
        applicationId,
        action: 'OFFER_ACCEPTED',
        actor: channel,
        fromStatus: application!.status,
        toStatus: 'READY_FOR_BOOKING',
        summary: `${offerNow!.signerName} accepted the offer and signed the agreement in the ${channel.fullName}: signature ${reading.signatureReference}.`,
        simulated: true,
        occurredAt: now,
      });
      await this.history.record(transaction, {
        applicationId,
        action: 'CHECKLIST_PASSED',
        actor: SYSTEM_ACTOR,
        fromStatus: 'READY_FOR_BOOKING',
        toStatus: 'READY_FOR_BOOKING',
        summary: CHECKLIST_PASSED_SUMMARY,
        occurredAt: now,
      });
    });
  }

  private refuseAcceptance(
    step: 'NOT_FOUND' | 'WRONG_STATE' | 'PROCEED',
  ): void {
    if (step === 'NOT_FOUND') throw applicationNotFound();
    if (step === 'WRONG_STATE') {
      throw wrongState('This application has no offer awaiting the borrower.');
    }
  }

  // -------------------------------------------------------------- reading

  /** An application's offer, or null. */
  offerOf(
    manager: EntityManager,
    applicationId: string,
  ): Promise<OfferEntity | null> {
    return manager.findOne(OfferEntity, { where: { applicationId } });
  }

  /** The offers of several applications, by application id. */
  async offersOf(
    manager: EntityManager,
    applicationIds: string[],
  ): Promise<Map<string, OfferEntity>> {
    if (applicationIds.length === 0) return new Map();
    const offers = await manager
      .createQueryBuilder(OfferEntity, 'offer')
      .where('offer.application_id IN (:...ids)', { ids: applicationIds })
      .getMany();
    return new Map(offers.map((offer) => [offer.applicationId, offer]));
  }

  /**
   * The pre-booking checklist of an application as it now stands, from
   * stored records alone. Null before approval.
   */
  async checklistFor(
    manager: EntityManager,
    application: ApplicationEntity,
    offer?: OfferEntity | null,
  ): Promise<ChecklistLine[] | null> {
    if (
      !APPROVED_STATUSES.includes(application.status) &&
      !SIGNED_STATUSES.includes(application.status)
    ) {
      return null;
    }
    const held =
      offer === undefined ? await this.offerOf(manager, application.id) : offer;
    return checklistOf(await this.approvalOf(manager, application), held);
  }

  /** What edition 2.0 adds to an application returned to staff. */
  async partsFor(
    manager: EntityManager,
    viewer: AuthenticatedUser,
    application: ApplicationEntity,
  ): Promise<OfferParts> {
    const offer = await this.offerOf(manager, application.id);
    let offerNotPrepared: string | null = null;
    if (offer === null && APPROVED_STATUSES.includes(application.status)) {
      const last = await manager.findOne(CaseHistoryEntryEntity, {
        where: { applicationId: application.id, action: 'OFFER_NOT_PREPARED' },
        order: { id: 'DESC' },
      });
      offerNotPrepared = last?.summary ?? null;
    }
    return {
      offer: offer ? toOfferView(offer) : null,
      documents: documentsOf(offer),
      checklist: await this.checklistFor(manager, application, offer),
      canPrepareOffer: canPrepareOffer(
        viewer.role,
        application.status,
        offer !== null,
      ),
      offerNotPrepared,
    };
  }

  /**
   * Who approved an application: the approver, by the name they had when
   * they approved, or the policy version that approved it automatically.
   */
  private async approvalOf(
    manager: EntityManager,
    application: Pick<ApplicationEntity, 'id'>,
  ): Promise<{ approvedBy: string | null; policyVersion: string | null }> {
    const approval = await manager.findOne(CaseHistoryEntryEntity, {
      where: { applicationId: application.id, action: 'APPLICATION_APPROVED' },
      order: { id: 'DESC' },
    });
    if (approval)
      return { approvedBy: approval.actorName, policyVersion: null };
    const decision = await manager.findOne(DecisionRecordEntity, {
      where: { applicationId: application.id },
      order: { sequence: 'DESC' },
    });
    return { approvedBy: null, policyVersion: decision?.policyVersion ?? null };
  }

  private ask<T>(
    service: string,
    call: () => Promise<T>,
  ): Promise<ProviderAnswer<T>> {
    return askProvider(service, call, {
      waitMs: this.config.get('PROVIDER_TIMEOUT_MS', { infer: true }),
      logger: this.logger,
    });
  }
}

/** The key an application's agreement is prepared under. */
export const offerKey = (applicationId: string): string =>
  `offer-${applicationId}`;
