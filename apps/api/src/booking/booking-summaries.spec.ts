import {
  bookedSummary,
  checkedSummary,
  failedSummary,
  RETRIED_SUMMARY,
  submittedSummary,
} from './booking-summaries';

/**
 * The exact words the case history carries for a booking.
 *
 * Spec: openspec/specs/case-history/spec.md ("Booking
 * acts are recorded").
 */
describe('booking summaries', () => {
  it('says what was submitted for booking', () => {
    expect(
      submittedSummary({
        amountCentavos: 15_000_000,
        tenorMonths: 24,
        monthlyRateBp: 120,
      }),
    ).toBe(
      'Submitted for booking: ₱150,000.00 over 24 months at 1.20% a month.',
    );
  });

  it('says whose booking was checked', () => {
    expect(checkedSummary('Marco Bautista')).toBe(
      'Checked the booking submitted by Marco Bautista.',
    );
  });

  it('says a retry was asked for', () => {
    expect(RETRIED_SUMMARY).toBe('Asked for the booking to be tried again.');
  });

  it('says what was booked and what was disbursed', () => {
    expect(
      bookedSummary({
        accountReference: 'LN-000001',
        instalments: 24,
        totalRepayableCentavos: 19_320_000,
        disbursedCentavos: 15_000_000,
      }),
    ).toBe(
      'Booked: loan account LN-000001, 24 instalments, ₱193,200.00 to repay. Disbursed ₱150,000.00.',
    );
  });

  it('in edition 2.0 names the account the funds were released to, by its last four characters', () => {
    expect(
      bookedSummary({
        accountReference: 'LN-000001',
        instalments: 24,
        totalRepayableCentavos: 19_320_000,
        disbursedCentavos: 15_000_000,
        receivingAccountReference: 'SAV-10004821',
      }),
    ).toBe(
      'Booked: loan account LN-000001, 24 instalments, ₱193,200.00 to repay. Disbursed ₱150,000.00 to the account ending 4821.',
    );
  });

  it('a booking with no receiving account, as in edition 1.0, reads as it always did', () => {
    expect(
      bookedSummary({
        accountReference: 'LN-000001',
        instalments: 24,
        totalRepayableCentavos: 19_320_000,
        disbursedCentavos: 15_000_000,
        receivingAccountReference: null,
      }),
    ).toBe(
      'Booked: loan account LN-000001, 24 instalments, ₱193,200.00 to repay. Disbursed ₱150,000.00.',
    );
  });

  describe('a failed booking', () => {
    it('says core banking did not answer, and that a retry is safe', () => {
      expect(failedSummary('CORE_BANKING', 'NO_ANSWER')).toBe(
        'The booking could not be completed: core banking did not answer. No loan has been recorded. It can be retried safely: the same request is sent again.',
      );
    });

    it('says the disbursement service did not answer, and that a retry is safe', () => {
      expect(failedSummary('DISBURSEMENT', 'NO_ANSWER')).toBe(
        'The booking could not be completed: the disbursement service did not answer. No loan has been recorded. It can be retried safely: the same request is sent again.',
      );
    });

    it('says core banking’s answer did not agree, that no funds were requested, and does not promise that a retry helps', () => {
      const summary = failedSummary('CORE_BANKING', 'DISAGREED');

      expect(summary).toBe(
        "The booking could not be completed: the answer from core banking did not agree with the booking, so no funds were requested. No loan has been recorded. A retry sends the same request again; core banking's answer has to be corrected first.",
      );
      expect(summary).not.toMatch(/did not answer|retried safely/);
    });

    it('says the disbursement service’s answer did not agree, without saying that no funds were requested', () => {
      const summary = failedSummary('DISBURSEMENT', 'DISAGREED');

      expect(summary).toBe(
        "The booking could not be completed: the answer from the disbursement service did not agree with the booking. No loan has been recorded. A retry sends the same request again; the disbursement service's answer has to be corrected first.",
      );
      expect(summary).not.toMatch(/no funds were requested|did not answer/);
    });
  });
});
