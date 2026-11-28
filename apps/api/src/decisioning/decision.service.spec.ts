import { sameResult } from './decision.service';
import type { DecisionResult } from './policy/policy.types';

/**
 * Whether a replayed result is the stored one. A replay is only worth
 * something if it can also say "no": every part of a result that differs
 * has to make the two differ.
 *
 * Spec: openspec/specs/credit-decision/spec.md ("Replaying a decision").
 * ADR-003 R4.
 */
describe('whether a replayed result is the stored one', () => {
  /** Joel Reyes's referral, written out by hand. */
  const result = (): DecisionResult => ({
    policyVersion: 'v1',
    outcome: 'REFER',
    complete: true,
    score: 612,
    grade: 'C',
    scoreParts: [
      { part: 'BASE', label: 'Starting points', points: 600 },
      { part: 'BUREAU_FILE', label: 'Length of the bureau file', points: 12 },
    ],
    rules: [
      {
        id: 'AGE',
        kind: 'KNOCKOUT',
        name: 'Aged 21 to 65',
        result: 'PASSED',
        value: '34',
      },
      {
        id: 'THIN_FILE',
        kind: 'TRIGGER',
        name: 'A bureau file shorter than 12 months',
        result: 'TRIGGERED',
        value: '8 months',
      },
    ],
    reasons: [
      { code: 'R-THIN-FILE', text: 'Thin credit bureau file.' },
      {
        code: 'R-SCORE-BAND',
        text: 'The score is in the referral band, 600 to 699.',
      },
    ],
    recommendedTerms: { amountCentavos: 10_000_000, tenorMonths: 36 },
    pricing: { grade: 'C', monthlyRateBp: 160 },
  });

  it('is, when every part is the same', () => {
    expect(sameResult(result(), result())).toBe(true);
  });

  it('is, when the same content comes back with its keys in another order, as it does from the database', () => {
    const reversed = (value: unknown): unknown =>
      Array.isArray(value)
        ? value.map(reversed)
        : value !== null && typeof value === 'object'
          ? Object.fromEntries(
              Object.entries(value)
                .reverse()
                .map(([key, inner]) => [key, reversed(inner)]),
            )
          : value;
    const stored = reversed(result()) as DecisionResult;

    expect(Object.keys(stored)).not.toEqual(Object.keys(result()));
    expect(sameResult(stored, result())).toBe(true);
  });

  it.each<[string, (changed: DecisionResult) => void]>([
    ['another policy version', (changed) => (changed.policyVersion = 'v2')],
    ['another outcome', (changed) => (changed.outcome = 'APPROVE')],
    [
      'another answer to whether it is complete',
      (changed) => (changed.complete = false),
    ],
    ['a score one point higher', (changed) => (changed.score = 613)],
    ['no score', (changed) => (changed.score = null)],
    ['another grade', (changed) => (changed.grade = 'B')],
    [
      'other points for one part',
      (changed) => (changed.scoreParts[1].points = 13),
    ],
    ['one part missing', (changed) => void changed.scoreParts.pop()],
    [
      'another result for one rule',
      (changed) => (changed.rules[1].result = 'NOT_TRIGGERED'),
    ],
    [
      'another value looked at by one rule',
      (changed) => (changed.rules[1].value = '9 months'),
    ],
    ['one rule missing', (changed) => void changed.rules.pop()],
    ['another reason code', (changed) => (changed.reasons[0].code = 'R-DTI')],
    [
      'other words for one reason',
      (changed) => (changed.reasons[0].text = 'Thin file.'),
    ],
    ['one reason missing', (changed) => void changed.reasons.pop()],
    [
      'the reasons in another order',
      (changed) => void changed.reasons.reverse(),
    ],
    [
      'a recommended amount one centavo higher',
      (changed) => (changed.recommendedTerms!.amountCentavos = 10_000_001),
    ],
    [
      'another recommended tenor',
      (changed) => (changed.recommendedTerms!.tenorMonths = 24),
    ],
    ['no recommended terms', (changed) => (changed.recommendedTerms = null)],
    [
      'a rate one basis point higher',
      (changed) => (changed.pricing!.monthlyRateBp = 161),
    ],
    ['no pricing', (changed) => (changed.pricing = null)],
  ])('is not, with %s', (_label, change) => {
    const changed = result();
    change(changed);

    expect(sameResult(result(), changed)).toBe(false);
    expect(sameResult(changed, result())).toBe(false);
  });
});
