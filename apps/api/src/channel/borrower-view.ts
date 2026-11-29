import type { ApplicationEntity } from '../applications/application.entity';
import type {
  ApplicationStatus,
  Channel,
} from '../applications/application.types';
import type { BorrowerLoanView } from '../booking/booking.service';
import type { OfferEntity } from '../offers/offer.entity';
import { type OfferView, toOfferView } from '../offers/offer.views';
import type { StatementRequestEntity } from '../statements/statement-request.entity';

/**
 * Where an application stands, as its borrower is told. Six words, and
 * never why: a score, a reason or a rule is staff's to see.
 */
export const BORROWER_STATUSES = [
  'RECEIVED',
  'STATEMENTS_NEEDED',
  'OFFER_READY',
  'SIGNED',
  'RELEASED',
  'NOT_APPROVED',
] as const;
export type BorrowerStatus = (typeof BORROWER_STATUSES)[number];

/**
 * The borrower's status for an application. An approved application reads
 * as received until its offer is prepared, and as an offer ready from then
 * until the borrower has accepted and signed.
 */
export function borrowerStatusOf(
  status: Exclude<ApplicationStatus, 'DRAFT'>,
  offerAwaitsBorrower: boolean,
): BorrowerStatus {
  switch (status) {
    case 'SUBMITTED':
    case 'REFERRED':
    case 'RECOMMENDED':
    case 'ESCALATED':
      return 'RECEIVED';
    case 'STATEMENTS_REQUESTED':
      return 'STATEMENTS_NEEDED';
    case 'AUTO_APPROVED':
    case 'APPROVED':
      return offerAwaitsBorrower ? 'OFFER_READY' : 'RECEIVED';
    case 'READY_FOR_BOOKING':
    case 'BOOKING_PENDING_CHECK':
    case 'BOOKING_FAILED':
      return 'SIGNED';
    case 'BOOKED':
      return 'RELEASED';
    case 'DECLINED':
      return 'NOT_APPROVED';
  }
}

/**
 * An application as the borrower's app is told of it. It carries no
 * decision, score, reason code, rule, recommendation or staff member's
 * name: this type has no field one could travel in.
 */
export interface BorrowerApplicationView {
  id: string;
  reference: string;
  channel: Channel;
  borrowerStatus: BorrowerStatus;
  requestedAmountCentavos: number;
  requestedTenorMonths: number;
  /** ISO 8601, UTC. */
  submittedAt: string;
  /**
   * The bank statements asked for, and when they were received. Null when
   * none was asked for. Nothing of their analysis is told.
   */
  statements: {
    months: number;
    /** ISO 8601, UTC. */
    requestedAt: string;
    receivedAt: string | null;
  } | null;
  /**
   * The offer, once prepared: the terms, what the loan costs, the account
   * the funds go to and the agreement, each part naming the provider that
   * produced it. Null until then.
   */
  offer: OfferView | null;
  /**
   * The loan, once booked: the account, what is to be repaid, the first
   * due date and the release of the funds, each part naming the provider
   * that produced it. Null until then.
   */
  loan: BorrowerLoanView | null;
}

/** The borrower's view of an application that is past a draft. */
export function toBorrowerView(
  application: ApplicationEntity,
  offer: OfferEntity | null = null,
  loan: BorrowerLoanView | null = null,
  statements: StatementRequestEntity | null = null,
): BorrowerApplicationView {
  if (
    application.status === 'DRAFT' ||
    application.requestedAmountCentavos === null ||
    application.requestedTenorMonths === null ||
    application.submittedAt === null
  ) {
    // A draft is staff's unfinished work and is never shown to a borrower.
    throw new Error('A draft has no borrower view.');
  }
  return {
    id: application.id,
    reference: application.reference,
    channel: application.channel,
    borrowerStatus: borrowerStatusOf(
      application.status,
      offer !== null && offer.acceptedAt === null,
    ),
    requestedAmountCentavos: application.requestedAmountCentavos,
    requestedTenorMonths: application.requestedTenorMonths,
    submittedAt: application.submittedAt.toISOString(),
    statements: statements
      ? {
          months: statements.months,
          requestedAt: statements.requestedAt.toISOString(),
          receivedAt: statements.receivedAt?.toISOString() ?? null,
        }
      : null,
    offer: offer ? toOfferView(offer) : null,
    loan,
  };
}
