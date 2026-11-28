import type { FieldChange } from '../case-history/case-history.types';
import { formatCentavos } from '../common/centavos';
import type { RequestedTerms } from './application-rules';
import { TERMS_VERSION } from './application.types';

/**
 * What the case history says about an application: the values an officer
 * can change while it is a draft, and the sentence written for each action.
 * Pure functions, so the wording is tested without a database.
 */

/** The values an officer can change on a draft, in the order of the form. */
export const EDITABLE_FIELDS = [
  'requestedAmountCentavos',
  'requestedTenorMonths',
  'declaredMonthlyIncomeCentavos',
  'monthlyObligationsCentavos',
  'consentCreditBureau',
  'consentDataProcessing',
  'consentTerms',
] as const;
export type EditableField = (typeof EDITABLE_FIELDS)[number];

export interface EditableValues {
  requestedAmountCentavos: number | null;
  requestedTenorMonths: number | null;
  declaredMonthlyIncomeCentavos: number | null;
  monthlyObligationsCentavos: number | null;
  consentCreditBureau: boolean;
  consentDataProcessing: boolean;
  consentTerms: boolean;
}

/** What a caller sent: a missing field is left alone, a null clears it. */
export type SentValues = {
  [Field in EditableField]?: EditableValues[Field] | null;
};

const AMOUNT_FIELDS = [
  'requestedAmountCentavos',
  'requestedTenorMonths',
  'declaredMonthlyIncomeCentavos',
  'monthlyObligationsCentavos',
] as const;
const CONSENT_FIELDS = [
  'consentCreditBureau',
  'consentDataProcessing',
  'consentTerms',
] as const;

/** Picks the editable values out of a larger record. */
export function editableValuesOf(source: EditableValues): EditableValues {
  return {
    requestedAmountCentavos: source.requestedAmountCentavos,
    requestedTenorMonths: source.requestedTenorMonths,
    declaredMonthlyIncomeCentavos: source.declaredMonthlyIncomeCentavos,
    monthlyObligationsCentavos: source.monthlyObligationsCentavos,
    consentCreditBureau: source.consentCreditBureau,
    consentDataProcessing: source.consentDataProcessing,
    consentTerms: source.consentTerms,
  };
}

/**
 * The values a draft will hold after a change. A field that was not sent
 * keeps its value. A field sent as null is cleared: a number becomes "not
 * entered", a consent becomes "not given".
 */
export function applySentValues(
  current: EditableValues,
  sent: SentValues,
): EditableValues {
  const next = { ...current };
  for (const field of AMOUNT_FIELDS) {
    const value = sent[field];
    if (value !== undefined) next[field] = value;
  }
  for (const field of CONSENT_FIELDS) {
    const value = sent[field];
    if (value !== undefined) next[field] = value ?? false;
  }
  return next;
}

const money = (value: unknown): string =>
  typeof value === 'number' ? formatCentavos(value) : 'not entered';
const months = (value: unknown): string =>
  typeof value === 'number'
    ? `${value} ${value === 1 ? 'month' : 'months'}`
    : 'not entered';
const yesNo = (value: unknown): string => (value === true ? 'yes' : 'no');

/** How each editable value is named and shown in a sentence. */
const DESCRIPTIONS: Record<
  EditableField,
  { label: string; show: (value: unknown) => string }
> = {
  requestedAmountCentavos: { label: 'the amount', show: money },
  requestedTenorMonths: { label: 'the tenor', show: months },
  declaredMonthlyIncomeCentavos: {
    label: 'the declared monthly income',
    show: money,
  },
  monthlyObligationsCentavos: {
    label: 'the monthly obligations',
    show: money,
  },
  consentCreditBureau: {
    label: 'consent to the credit bureau check',
    show: yesNo,
  },
  consentDataProcessing: {
    label: 'consent to data processing',
    show: yesNo,
  },
  consentTerms: {
    label: 'agreement to the terms and conditions',
    show: yesNo,
  },
};

/** "₱150,000.00 over 24 months", or whichever part has been entered. */
function describeTerms(terms: RequestedTerms): string {
  const amount = terms.requestedAmountCentavos;
  const tenor = terms.requestedTenorMonths;
  if (amount !== null && tenor !== null) {
    return `${money(amount)} over ${months(tenor)}`;
  }
  if (amount !== null) return money(amount);
  if (tenor !== null) return months(tenor);
  return '';
}

export function createdSummary(
  productName: string,
  applicantName: string,
  terms: RequestedTerms,
): string {
  const what = `Created a ${productName} application for ${applicantName}`;
  const requested = describeTerms(terms);
  return requested ? `${what}: ${requested}` : what;
}

export function updatedSummary(changes: FieldChange[]): string {
  const described = changes.map((change) => {
    const { label, show } = DESCRIPTIONS[change.field as EditableField];
    return `${label} from ${show(change.before)} to ${show(change.after)}`;
  });
  return `Changed ${described.join('; ')}`;
}

export const SUBMITTED_SUMMARY = `Submitted the application. Consent recorded for the credit bureau check, data processing, and terms and conditions version ${TERMS_VERSION}.`;

/**
 * The one entry for an application that arrived from the borrower's app:
 * it was never a draft, so its creation and its submission are one act, by
 * the app on the customer's behalf.
 */
export function receivedSummary(
  channelName: string,
  applicantName: string,
  terms: RequestedTerms,
): string {
  return `Received from the ${channelName} on ${applicantName}'s behalf: ${describeTerms(terms)}, with all three consents, terms version ${TERMS_VERSION}.`;
}

/** APP-000001. The number comes from a database sequence. */
export function formatReference(sequenceNumber: number): string {
  return `APP-${String(sequenceNumber).padStart(6, '0')}`;
}
