import {
  checkProductLimits,
  missingForSubmission,
  type SubmissionValues,
} from './application-rules';

/** The seeded Personal Loan: ₱20,000.00 to ₱500,000.00, 6 to 36 months. */
const personalLoan = {
  minAmountCentavos: 2_000_000,
  maxAmountCentavos: 50_000_000,
  minTenorMonths: 6,
  maxTenorMonths: 36,
};

describe('checkProductLimits', () => {
  const fieldsRefused = (amount: number | null, tenor: number | null) =>
    checkProductLimits(personalLoan, {
      requestedAmountCentavos: amount,
      requestedTenorMonths: tenor,
    }).map((problem) => problem.field);

  it.each([
    ['₱19,999.99, one centavo below the minimum', 1_999_999, false],
    ['₱20,000.00, the minimum', 2_000_000, true],
    ['₱150,000.00', 15_000_000, true],
    ['₱500,000.00, the maximum', 50_000_000, true],
    ['₱500,000.01, one centavo above the maximum', 50_000_001, false],
    ['zero', 0, false],
    ['the largest amount a request may carry', 100_000_000_000, false],
  ])('amount of %s', (_label, amount, allowed) => {
    expect(fieldsRefused(amount, 24)).toEqual(
      allowed ? [] : ['requestedAmountCentavos'],
    );
  });

  it.each([
    ['5 months, one below the minimum', 5, false],
    ['6 months, the minimum', 6, true],
    ['24 months', 24, true],
    ['36 months, the maximum', 36, true],
    ['37 months, one above the maximum', 37, false],
    ['zero', 0, false],
    ['the longest tenor a request may carry', 1200, false],
  ])('tenor of %s', (_label, tenor, allowed) => {
    expect(fieldsRefused(15_000_000, tenor)).toEqual(
      allowed ? [] : ['requestedTenorMonths'],
    );
  });

  it('reports both when both are wrong', () => {
    expect(fieldsRefused(100, 60)).toEqual([
      'requestedAmountCentavos',
      'requestedTenorMonths',
    ]);
  });

  it('accepts a draft that has neither yet', () => {
    expect(fieldsRefused(null, null)).toEqual([]);
  });

  it('checks the one that is entered when the other is not', () => {
    expect(fieldsRefused(50_000_001, null)).toEqual([
      'requestedAmountCentavos',
    ]);
    expect(fieldsRefused(null, 37)).toEqual(['requestedTenorMonths']);
  });

  it('states the limit in pesos and in months', () => {
    const [amount, tenor] = checkProductLimits(personalLoan, {
      requestedAmountCentavos: 1,
      requestedTenorMonths: 1,
    });

    expect(amount.messages).toEqual([
      'The amount must be between ₱20,000.00 and ₱500,000.00.',
    ]);
    expect(tenor.messages).toEqual([
      'The tenor must be between 6 and 36 months.',
    ]);
  });

  it('uses the limits it is given, not fixed ones', () => {
    const lowered = { ...personalLoan, maxAmountCentavos: 40_000_000 };

    const problems = checkProductLimits(lowered, {
      requestedAmountCentavos: 50_000_000,
      requestedTenorMonths: 36,
    });

    expect(problems).toEqual([
      {
        field: 'requestedAmountCentavos',
        messages: ['The amount must be between ₱20,000.00 and ₱400,000.00.'],
      },
    ]);
  });
});

describe('missingForSubmission', () => {
  const complete: SubmissionValues = {
    requestedAmountCentavos: 15_000_000,
    requestedTenorMonths: 24,
    declaredMonthlyIncomeCentavos: 7_800_000,
    monthlyObligationsCentavos: 1_200_000,
    consentCreditBureau: true,
    consentDataProcessing: true,
    consentTerms: true,
  };
  const missingFields = (values: SubmissionValues) =>
    missingForSubmission(values).map((problem) => problem.field);

  it('finds nothing missing in a complete application', () => {
    expect(missingForSubmission(complete)).toEqual([]);
  });

  it.each<[keyof SubmissionValues, null | false]>([
    ['requestedAmountCentavos', null],
    ['requestedTenorMonths', null],
    ['declaredMonthlyIncomeCentavos', null],
    ['monthlyObligationsCentavos', null],
    ['consentCreditBureau', false],
    ['consentDataProcessing', false],
    ['consentTerms', false],
  ])('names %s when only that is missing', (field, empty) => {
    expect(missingFields({ ...complete, [field]: empty })).toEqual([field]);
  });

  it('treats obligations of zero as an answer, not as missing', () => {
    expect(
      missingForSubmission({ ...complete, monthlyObligationsCentavos: 0 }),
    ).toEqual([]);
  });

  it('lists every item of an empty draft, in the order of the form', () => {
    expect(
      missingFields({
        requestedAmountCentavos: null,
        requestedTenorMonths: null,
        declaredMonthlyIncomeCentavos: null,
        monthlyObligationsCentavos: null,
        consentCreditBureau: false,
        consentDataProcessing: false,
        consentTerms: false,
      }),
    ).toEqual([
      'requestedAmountCentavos',
      'requestedTenorMonths',
      'declaredMonthlyIncomeCentavos',
      'monthlyObligationsCentavos',
      'consentCreditBureau',
      'consentDataProcessing',
      'consentTerms',
    ]);
  });

  it('lists exactly what is missing and nothing else', () => {
    expect(
      missingFields({
        ...complete,
        requestedTenorMonths: null,
        declaredMonthlyIncomeCentavos: null,
        consentDataProcessing: false,
      }),
    ).toEqual([
      'requestedTenorMonths',
      'declaredMonthlyIncomeCentavos',
      'consentDataProcessing',
    ]);
  });

  it('says how to answer when there are no obligations', () => {
    const [problem] = missingForSubmission({
      ...complete,
      monthlyObligationsCentavos: null,
    });

    expect(problem.messages).toEqual([
      'The monthly obligations are required. Enter 0 if there are none.',
    ]);
  });
});
