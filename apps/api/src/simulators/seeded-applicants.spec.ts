import { DEMO_APPLICANTS } from '../demo-data/demo-applicants';
import { DEMO_PRODUCT } from '../demo-data/demo-product';
import { POLICY_V1 } from '../decisioning/policy/policy-v1';
import type { DecisionInputs } from '../decisioning/policy/policy.types';
import { SimulatedCreditBureau } from './simulated-credit-bureau';
import { SimulatedScreening } from './simulated-screening';
import type { SimulatorSwitches } from './simulator-switches.service';

/**
 * The five seeded applicants, decided by policy v1 on the simulators' own
 * answers, on 1 December 2026. This is where the seed data, the simulated
 * files and the scorecard's numbers have to agree: the PRD's two flows give
 * 742 for Maria Santos and 612 for Joel Reyes.
 *
 * Spec: "An application is decided when it is submitted".
 */
const switches = {
  takeNext: () => Promise.resolve('OK'),
} as unknown as SimulatorSwitches;
const bureau = new SimulatedCreditBureau(switches);
const screening = new SimulatedScreening(switches);

async function decide(
  name: string,
  amountCentavos: number,
  tenorMonths: number,
) {
  const applicant = DEMO_APPLICANTS.find((each) => each.fullName === name)!;
  const subject = {
    reference: applicant.reference,
    fullName: applicant.fullName,
    dateOfBirth: applicant.dateOfBirth,
  };
  const inputs: DecisionInputs = {
    decisionDate: '2026-12-01',
    application: {
      requestedAmountCentavos: amountCentavos,
      requestedTenorMonths: tenorMonths,
      // What is on file, which is what the form is pre-filled with.
      declaredMonthlyIncomeCentavos: applicant.monthlyIncomeCentavos,
      monthlyObligationsCentavos: applicant.monthlyObligationsCentavos,
    },
    applicant: {
      reference: applicant.reference,
      dateOfBirth: applicant.dateOfBirth,
      employedSince: applicant.employedSince,
    },
    product: {
      code: DEMO_PRODUCT.code,
      autoApprovalLimitCentavos: DEMO_PRODUCT.autoApprovalLimitCentavos,
      monthlyRateBpByGrade: DEMO_PRODUCT.monthlyRateBpByGrade,
    },
    screening: { status: 'ANSWERED', answer: await screening.screen(subject) },
    bureau: { status: 'ANSWERED', answer: await bureau.getReport(subject) },
  };
  const result = POLICY_V1.decide(inputs);
  return { ...result, codes: result.reasons.map((reason) => reason.code) };
}

describe('the seeded applicants under policy v1, on 1 December 2026', () => {
  it('approves Maria Santos: 742, grade A', async () => {
    const result = await decide('Maria Santos', 15_000_000, 24);

    expect(result).toMatchObject({
      outcome: 'APPROVE',
      score: 742,
      grade: 'A',
      codes: [],
      recommendedTerms: { amountCentavos: 15_000_000, tenorMonths: 24 },
      pricing: { grade: 'A', monthlyRateBp: 120 },
    });
    expect(result.scoreParts.map((part) => part.points)).toEqual([
      350, 235, 87, 70, 0,
    ]);
  });

  it('refers Joel Reyes: 612, grade C, a thin file, and recommends ₱100,000.00', async () => {
    const result = await decide('Joel Reyes', 20_000_000, 36);

    expect(result).toMatchObject({
      outcome: 'REFER',
      score: 612,
      grade: 'C',
      codes: ['R-THIN-FILE', 'R-SCORE-BAND'],
      recommendedTerms: { amountCentavos: 10_000_000, tenorMonths: 36 },
      pricing: { grade: 'C', monthlyRateBp: 160 },
    });
    expect(result.scoreParts.map((part) => part.points)).toEqual([
      350, 145, 87, 30, 0,
    ]);
  });

  it('declines Ramon Cruz on a sanctions match, without a score', async () => {
    const result = await decide('Ramon Cruz', 5_000_000, 12);

    expect(result).toMatchObject({
      outcome: 'DECLINE',
      score: null,
      grade: null,
      codes: ['K-SANCTIONS'],
      recommendedTerms: null,
      pricing: null,
    });
  });

  it('refers Nico Villareal: 615, grade C, for debt at 43% of income', async () => {
    const result = await decide('Nico Villareal', 25_000_000, 24);

    expect(result).toMatchObject({
      outcome: 'REFER',
      score: 615,
      grade: 'C',
      codes: ['R-DTI', 'R-SCORE-BAND'],
      recommendedTerms: { amountCentavos: 25_000_000, tenorMonths: 24 },
    });
    expect(
      result.rules.find((rule) => rule.id === 'DEBT_REFERRAL')?.value,
    ).toBe('43.00%');
  });

  it('refers Rafael Gomez: 707, grade B, for the amount alone, and recommends the limit', async () => {
    const result = await decide('Rafael Gomez', 50_000_000, 36);

    expect(result).toMatchObject({
      outcome: 'REFER',
      score: 707,
      grade: 'B',
      codes: ['R-AMOUNT'],
      recommendedTerms: { amountCentavos: 30_000_000, tenorMonths: 36 },
      pricing: { grade: 'B', monthlyRateBp: 140 },
    });
  });

  it('gives every decline and referral among them at least one reason with its sentence', async () => {
    for (const [name, amount, tenor] of [
      ['Joel Reyes', 20_000_000, 36],
      ['Ramon Cruz', 5_000_000, 12],
      ['Nico Villareal', 25_000_000, 24],
      ['Rafael Gomez', 50_000_000, 36],
    ] as const) {
      const result = await decide(name, amount, tenor);
      expect(result.reasons.length).toBeGreaterThan(0);
      for (const reason of result.reasons) {
        expect(reason.text.endsWith('.')).toBe(true);
      }
    }
  });
});
