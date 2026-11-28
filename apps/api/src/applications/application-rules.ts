import { formatCentavos } from '../common/centavos';
import type { FieldError } from '../common/problem-details';

/**
 * The two lending rules of application capture, as pure functions: values
 * in, a list of field problems out. No database and no clock, so every
 * boundary can be tested directly. The service reads the stored product and
 * application inside its transaction and calls these immediately before it
 * writes (ADR-002 R2, R5).
 */

export interface ProductLimits {
  minAmountCentavos: number;
  maxAmountCentavos: number;
  minTenorMonths: number;
  maxTenorMonths: number;
}

export interface RequestedTerms {
  requestedAmountCentavos: number | null;
  requestedTenorMonths: number | null;
}

/**
 * An amount or tenor outside what the product allows. A value not yet
 * entered is not a problem here: a draft may be partial.
 */
export function checkProductLimits(
  product: ProductLimits,
  terms: RequestedTerms,
): FieldError[] {
  const problems: FieldError[] = [];
  const amount = terms.requestedAmountCentavos;
  const tenor = terms.requestedTenorMonths;

  if (
    amount !== null &&
    (amount < product.minAmountCentavos || amount > product.maxAmountCentavos)
  ) {
    problems.push({
      field: 'requestedAmountCentavos',
      messages: [
        `The amount must be between ${formatCentavos(product.minAmountCentavos)} and ${formatCentavos(product.maxAmountCentavos)}.`,
      ],
    });
  }

  if (
    tenor !== null &&
    (tenor < product.minTenorMonths || tenor > product.maxTenorMonths)
  ) {
    problems.push({
      field: 'requestedTenorMonths',
      messages: [
        `The tenor must be between ${product.minTenorMonths} and ${product.maxTenorMonths} months.`,
      ],
    });
  }

  return problems;
}

export interface SubmissionValues extends RequestedTerms {
  declaredMonthlyIncomeCentavos: number | null;
  monthlyObligationsCentavos: number | null;
  consentCreditBureau: boolean;
  consentDataProcessing: boolean;
  consentTerms: boolean;
}

/**
 * Everything an application still needs before it can be submitted, one
 * entry per missing item. Obligations of zero are an answer ("none") and
 * are not missing; obligations never entered are.
 */
export function missingForSubmission(values: SubmissionValues): FieldError[] {
  const missing: FieldError[] = [];
  const require = (present: boolean, field: string, message: string) => {
    if (!present) missing.push({ field, messages: [message] });
  };

  require(values.requestedAmountCentavos !==
    null, 'requestedAmountCentavos', 'The amount is required.');
  require(values.requestedTenorMonths !==
    null, 'requestedTenorMonths', 'The tenor is required.');
  require(values.declaredMonthlyIncomeCentavos !==
    null, 'declaredMonthlyIncomeCentavos', 'The declared monthly income is required.');
  require(values.monthlyObligationsCentavos !==
    null, 'monthlyObligationsCentavos', 'The monthly obligations are required. Enter 0 if there are none.');
  require(values.consentCreditBureau, 'consentCreditBureau', 'Consent to the credit bureau check is required.');
  require(values.consentDataProcessing, 'consentDataProcessing', 'Consent to data processing is required.');
  require(values.consentTerms, 'consentTerms', 'Agreement to the terms and conditions is required.');

  return missing;
}
