import { diffFields } from '../case-history/field-changes';
import {
  applySentValues,
  createdSummary,
  EDITABLE_FIELDS,
  type EditableValues,
  formatReference,
  SUBMITTED_SUMMARY,
  updatedSummary,
} from './application-history';

const draft: EditableValues = {
  requestedAmountCentavos: 15_000_000,
  requestedTenorMonths: 24,
  declaredMonthlyIncomeCentavos: 7_800_000,
  monthlyObligationsCentavos: 1_200_000,
  consentCreditBureau: true,
  consentDataProcessing: false,
  consentTerms: false,
};

describe('applySentValues', () => {
  it('leaves alone what was not sent', () => {
    expect(applySentValues(draft, { requestedTenorMonths: 12 })).toEqual({
      ...draft,
      requestedTenorMonths: 12,
    });
  });

  it('clears a number sent as null', () => {
    expect(
      applySentValues(draft, { requestedTenorMonths: null })
        .requestedTenorMonths,
    ).toBeNull();
  });

  it('treats a consent sent as null as not given', () => {
    expect(
      applySentValues(draft, { consentCreditBureau: null }).consentCreditBureau,
    ).toBe(false);
  });

  it('accepts zero obligations as a value, not as "not sent"', () => {
    expect(
      applySentValues(draft, { monthlyObligationsCentavos: 0 })
        .monthlyObligationsCentavos,
    ).toBe(0);
  });

  it('does not change the values it was given', () => {
    applySentValues(draft, { requestedAmountCentavos: 1 });

    expect(draft.requestedAmountCentavos).toBe(15_000_000);
  });
});

describe('diffFields', () => {
  it('lists only the values that differ, with old and new', () => {
    const next = applySentValues(draft, {
      requestedAmountCentavos: 20_000_000,
      requestedTenorMonths: 36,
      declaredMonthlyIncomeCentavos: 7_800_000,
    });

    expect(diffFields(EDITABLE_FIELDS, draft, next)).toEqual([
      {
        field: 'requestedAmountCentavos',
        before: 15_000_000,
        after: 20_000_000,
      },
      { field: 'requestedTenorMonths', before: 24, after: 36 },
    ]);
  });

  it('finds nothing when a save changes nothing', () => {
    expect(diffFields(EDITABLE_FIELDS, draft, { ...draft })).toEqual([]);
  });

  it('records a value being cleared and a value being entered', () => {
    const cleared = applySentValues(draft, { requestedTenorMonths: null });

    expect(diffFields(EDITABLE_FIELDS, draft, cleared)).toEqual([
      { field: 'requestedTenorMonths', before: 24, after: null },
    ]);
    expect(diffFields(EDITABLE_FIELDS, cleared, draft)).toEqual([
      { field: 'requestedTenorMonths', before: null, after: 24 },
    ]);
  });
});

describe('history summaries', () => {
  it('describes a creation with the amount in pesos and the tenor in months', () => {
    expect(
      createdSummary('Personal Loan', 'Maria Santos', {
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
      }),
    ).toBe(
      'Created a Personal Loan application for Maria Santos: ₱150,000.00 over 24 months',
    );
  });

  it('describes a creation with nothing entered yet', () => {
    expect(
      createdSummary('Personal Loan', 'Joel Reyes', {
        requestedAmountCentavos: null,
        requestedTenorMonths: null,
      }),
    ).toBe('Created a Personal Loan application for Joel Reyes');
  });

  it('describes a creation with only one of the two entered', () => {
    expect(
      createdSummary('Personal Loan', 'Joel Reyes', {
        requestedAmountCentavos: 20_000_000,
        requestedTenorMonths: null,
      }),
    ).toBe('Created a Personal Loan application for Joel Reyes: ₱200,000.00');
    expect(
      createdSummary('Personal Loan', 'Joel Reyes', {
        requestedAmountCentavos: null,
        requestedTenorMonths: 1,
      }),
    ).toBe('Created a Personal Loan application for Joel Reyes: 1 month');
  });

  it('describes each changed value with what it was and what it became', () => {
    expect(
      updatedSummary([
        {
          field: 'requestedAmountCentavos',
          before: 15_000_000,
          after: 20_000_000,
        },
        { field: 'requestedTenorMonths', before: 24, after: 36 },
      ]),
    ).toBe(
      'Changed the amount from ₱150,000.00 to ₱200,000.00; the tenor from 24 months to 36 months',
    );
  });

  it('says "not entered" for an empty value and yes or no for a consent', () => {
    expect(
      updatedSummary([
        {
          field: 'declaredMonthlyIncomeCentavos',
          before: null,
          after: 5_600_000,
        },
        { field: 'monthlyObligationsCentavos', before: 600_000, after: null },
        { field: 'consentDataProcessing', before: false, after: true },
        { field: 'consentTerms', before: true, after: false },
        { field: 'consentCreditBureau', before: false, after: true },
      ]),
    ).toBe(
      'Changed the declared monthly income from not entered to ₱56,000.00; ' +
        'the monthly obligations from ₱6,000.00 to not entered; ' +
        'consent to data processing from no to yes; ' +
        'agreement to the terms and conditions from yes to no; ' +
        'consent to the credit bureau check from no to yes',
    );
  });

  it('records the consents and the terms version at submission', () => {
    expect(SUBMITTED_SUMMARY).toBe(
      'Submitted the application. Consent recorded for the credit bureau check, data processing, and terms and conditions version 3.2.',
    );
  });
});

describe('formatReference', () => {
  it.each([
    [1, 'APP-000001'],
    [42, 'APP-000042'],
    [999_999, 'APP-999999'],
  ])('formats %d as %s', (sequenceNumber, reference) => {
    expect(formatReference(sequenceNumber)).toBe(reference);
  });
});
