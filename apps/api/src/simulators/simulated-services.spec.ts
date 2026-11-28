import {
  ProviderUnavailableError,
  type SubjectIdentity,
} from '@whitebank/contracts';
import { DEMO_APPLICANTS } from '../demo-data/demo-applicants';
import { SimulatedCreditBureau } from './simulated-credit-bureau';
import { SimulatedScreening } from './simulated-screening';
import type { CallBehaviour } from './simulator-setting.entity';
import type { SimulatorSwitches } from './simulator-switches.service';

/** Spec: openspec/changes/add-credit-decision/specs/simulated-services/spec.md */

/** Switches that answer as told, without a database. */
const switches = (behaviour: CallBehaviour = 'OK') =>
  ({
    takeNext: () => Promise.resolve(behaviour),
  }) as unknown as SimulatorSwitches;

const subject = (name: string): SubjectIdentity => {
  const applicant = DEMO_APPLICANTS.find((each) => each.fullName === name);
  if (!applicant) throw new Error(`${name} is not a seeded applicant`);
  return {
    reference: applicant.reference,
    fullName: applicant.fullName,
    dateOfBirth: applicant.dateOfBirth,
  };
};
const stranger: SubjectIdentity = {
  reference: 'APL-9999',
  fullName: 'Someone Else',
  dateOfBirth: '1990-01-01',
};

describe('the simulated credit bureau', () => {
  const bureau = new SimulatedCreditBureau(switches());

  it.each([
    ['Maria Santos', 'FULL', 748, 6],
    ['Joel Reyes', 'THIN', null, 1],
    ['Ramon Cruz', 'FULL', 655, 4],
    ['Nico Villareal', 'FULL', 671, 5],
    ['Rafael Gomez', 'FULL', 698, 9],
  ])(
    '%s: a %s file, bureau score %s, %d trade lines, nothing adverse',
    async (name, fileDepth, bureauScore, tradeLines) => {
      expect(await bureau.getReport(subject(name))).toEqual({
        provider: { provider: 'simulated-credit-bureau', mode: 'simulated' },
        fileDepth,
        bureauScore,
        tradeLines,
        missedPaymentLast12Months: false,
        existingDefault: false,
      });
    },
  );

  it('gives the same answer to the same question', async () => {
    const first = await bureau.getReport(subject('Maria Santos'));
    const second = await bureau.getReport(subject('Maria Santos'));

    expect(second).toEqual(first);
  });

  it('has a thin, empty file for someone it does not know', async () => {
    expect(await bureau.getReport(stranger)).toMatchObject({
      fileDepth: 'THIN',
      bureauScore: null,
      tradeLines: 0,
      missedPaymentLast12Months: false,
      existingDefault: false,
    });
  });

  it('fails as an outage when its next call is set to', async () => {
    const down = new SimulatedCreditBureau(switches('OUTAGE'));

    const failure = await down
      .getReport(subject('Maria Santos'))
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ProviderUnavailableError);
    expect(failure).toMatchObject({
      provider: 'simulated-credit-bureau',
      reason: 'OUTAGE',
    });
  });

  it('does not answer at all when its next call is set to time out', async () => {
    const slow = new SimulatedCreditBureau(switches('TIMEOUT'));
    const answered = jest.fn();

    void slow.getReport(subject('Maria Santos')).then(answered, answered);
    // Long enough for anything that was ever going to answer.
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(answered).not.toHaveBeenCalled();
  });
});

describe('the simulated screening service', () => {
  const screening = new SimulatedScreening(switches());

  it('verifies all five seeded applicants and matches only Ramon Cruz', async () => {
    const results = await Promise.all(
      DEMO_APPLICANTS.map(async (applicant) => {
        const result = await screening.screen(subject(applicant.fullName));
        return [
          applicant.fullName,
          result.identityVerified,
          result.sanctionsMatch,
        ];
      }),
    );

    expect(results).toEqual([
      ['Maria Santos', true, false],
      ['Joel Reyes', true, false],
      ['Ramon Cruz', true, true],
      ['Nico Villareal', true, false],
      ['Rafael Gomez', true, false],
    ]);
  });

  it('verifies and clears someone it does not know', async () => {
    expect(await screening.screen(stranger)).toMatchObject({
      identityVerified: true,
      sanctionsMatch: false,
    });
  });

  it('says where its answer came from', async () => {
    expect((await screening.screen(subject('Maria Santos'))).provider).toEqual({
      provider: 'simulated-screening',
      mode: 'simulated',
    });
  });

  it('fails as an outage when its next call is set to', async () => {
    const down = new SimulatedScreening(switches('OUTAGE'));

    await expect(down.screen(subject('Maria Santos'))).rejects.toMatchObject({
      provider: 'simulated-screening',
      reason: 'OUTAGE',
    });
  });

  it('does not answer at all when its next call is set to time out', async () => {
    const slow = new SimulatedScreening(switches('TIMEOUT'));
    const answered = jest.fn();

    void slow.screen(subject('Maria Santos')).then(answered, answered);
    // Long enough for anything that was ever going to answer.
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(answered).not.toHaveBeenCalled();
  });
});
