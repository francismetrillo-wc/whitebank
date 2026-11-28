import { describe, expect, it } from "vitest";
import {
  coreDidNotAgree,
  coreDidNotAnswer,
  disbursementDidNotAgree,
  disbursementDidNotAnswer,
  joelLoan,
  mariaApprovedItem,
  mariaBookedOnRetry,
  mariaChecked,
  mariaDisbursement,
  mariaFailed,
  mariaLoan,
  mariaPending,
  mayCheck,
  mayRetry,
  maySubmit,
  NO_BOOKING_ACTIONS,
  ownBooking,
} from "@/test-support/bookings";
import {
  bookedTermsText,
  BOOKING_ACT_WORDS,
  BOOKING_ACTS,
  BOOKING_ROUTES,
  bookingActionOf,
  bookingBlockedText,
  bookingLinks,
  bookingNotice,
  bookingProblemOf,
  bookingWaitingText,
  describeBooking,
  describeBookingItem,
  describeDisbursement,
  describeFailure,
  describeLoan,
  earlierAttemptText,
  isBookingAct,
} from "./bookings";

/**
 * Spec: openspec/specs/booking/spec.md, "Console
 * bookings" and "Console booked loan and failed booking".
 */

const APP = "a7a3e776-f516-411b-afbb-c3db348cadc2";

describe("the booking acts", () => {
  it("are submit, check and retry, each with its route in the API", () => {
    expect([...BOOKING_ACTS]).toEqual(["submit", "check", "retry"]);
    expect(BOOKING_ROUTES).toEqual({
      submit: "booking",
      check: "booking/check",
      retry: "booking/retry",
    });
    expect(BOOKING_ACTS.map(bookingActionOf)).toEqual([
      "SUBMIT",
      "CHECK",
      "RETRY",
    ]);
  });

  it.each(["approve", "", "booking", "check/../retry", "CHECK"])(
    "does not take %j from an address for an act",
    (value) => {
      expect(isBookingAct(value)).toBe(false);
    },
  );

  /** Scenario: A confirmation states what it will do. */
  it("says what each act will do, before it does", () => {
    expect(BOOKING_ACT_WORDS.submit.label).toBe("Submit for booking");
    expect(BOOKING_ACT_WORDS.submit.question("APP-000001")).toBe(
      "Submit APP-000001 for booking?",
    );
    expect(BOOKING_ACT_WORDS.submit.consequence).toMatch(
      /Nothing is opened and no funds are released until then/,
    );

    expect(BOOKING_ACT_WORDS.check.label).toBe("Check and book");
    expect(BOOKING_ACT_WORDS.check.consequence).toBe(
      "Confirming opens the loan account in core banking and releases the funds. This cannot be undone.",
    );

    expect(BOOKING_ACT_WORDS.retry.label).toBe("Retry");
    expect(BOOKING_ACT_WORDS.retry.consequence).toMatch(
      /same request is sent again, with the same key/,
    );
  });

  it("offers a link for each act the API allows, and for no other", () => {
    expect(bookingLinks(APP, maySubmit)).toEqual([
      {
        href: `/applications/${APP}/booking/submit`,
        label: "Submit for booking",
      },
    ]);
    expect(bookingLinks(APP, mayCheck)).toEqual([
      { href: `/applications/${APP}/booking/check`, label: "Check and book" },
    ]);
    expect(bookingLinks(APP, mayRetry)).toEqual([
      { href: `/applications/${APP}/booking/retry`, label: "Retry" },
    ]);
    expect(bookingLinks(APP, NO_BOOKING_ACTIONS)).toEqual([]);
    expect(bookingLinks(APP, ownBooking)).toEqual([]);
  });
});

describe("what a user is told when the next step is not theirs", () => {
  /** Scenario: The maker is told why checking is not offered. */
  it("tells the maker of a booking that someone else has to check it", () => {
    expect(bookingBlockedText(ownBooking)).toBe(
      "You submitted this booking, so someone else has to check it.",
    );
    expect(bookingBlockedText(mayCheck)).toBeNull();
    expect(bookingBlockedText(NO_BOOKING_ACTIONS)).toBeNull();
    // And says that, not that it is waiting for a supervisor.
    expect(bookingWaitingText("BOOKING_PENDING_CHECK", ownBooking)).toBeNull();
  });

  /** Scenario: A loan operations user is told what a booking is waiting for. */
  it("says an approved application is waiting to be submitted, to a user who cannot submit it", () => {
    for (const status of ["AUTO_APPROVED", "APPROVED"]) {
      expect(bookingWaitingText(status, NO_BOOKING_ACTIONS)).toBe(
        "This application is approved. It is waiting for a loan operations user to submit it for booking.",
      );
      expect(bookingWaitingText(status, maySubmit)).toBeNull();
    }
  });

  it("says a pending booking is waiting for a supervisor, to a user who cannot check it", () => {
    expect(
      bookingWaitingText("BOOKING_PENDING_CHECK", NO_BOOKING_ACTIONS),
    ).toBe(
      "This booking is waiting for a loan operations supervisor to check it.",
    );
    expect(bookingWaitingText("BOOKING_PENDING_CHECK", mayCheck)).toBeNull();
  });

  it("says a failed booking can be retried by loan operations, to a user who cannot retry it", () => {
    expect(bookingWaitingText("BOOKING_FAILED", NO_BOOKING_ACTIONS)).toBe(
      "This booking failed. A loan operations user or supervisor can retry it.",
    );
    expect(bookingWaitingText("BOOKING_FAILED", mayRetry)).toBeNull();
  });

  it.each(["BOOKED", "DRAFT", "REFERRED", "RECOMMENDED", "DECLINED"])(
    "says nothing is awaited for an application that is %s",
    (status) => {
      expect(bookingWaitingText(status, NO_BOOKING_ACTIONS)).toBeNull();
    },
  );
});

describe("describeBooking", () => {
  it("says what is to be booked, who prepared it, and that it is not yet checked", () => {
    expect(describeBooking(mariaPending)).toEqual({
      terms: "₱150,000.00 over 24 months at 1.20% a month",
      made: expect.stringMatching(/^Submitted by Marco Bautista on .+\.$/),
      checked: "Not yet checked.",
      attempts: "No attempt yet",
      key: "0f8c2d4e-6a1b-4c3d-9e5f-7a8b9c0d1e2f",
    });
  });

  it("says who checked it, and counts its attempts", () => {
    expect(describeBooking(mariaChecked)).toMatchObject({
      checked: expect.stringMatching(/^Checked by Ella Reyes on .+\.$/),
      attempts: "1 attempt",
    });
    expect(describeBooking(mariaBookedOnRetry).attempts).toBe("2 attempts");
  });

  it("writes terms as an amount, a tenor and a monthly rate", () => {
    expect(
      bookedTermsText({
        amountCentavos: 12_000_000,
        tenorMonths: 36,
        monthlyRateBp: 160,
      }),
    ).toBe("₱120,000.00 over 36 months at 1.60% a month");
  });
});

describe("describeFailure", () => {
  /** Scenario: A failed booking in the console. */
  it("says core banking did not answer, and that retrying is safe because the same request is sent again", () => {
    const failure = describeFailure(coreDidNotAnswer);

    expect(failure.what).toBe(
      "Core banking did not answer. Lending has recorded no loan.",
    );
    expect(failure.retry).toBe(
      "Retrying is safe: the same request is sent again with the same key, so nothing can be opened or released twice.",
    );
    expect(failure.simulated).toBe(true);
    expect(failure.when).toMatch(/^Failed on .+\.$/);
  });

  it("says the disbursement service did not answer", () => {
    expect(describeFailure(disbursementDidNotAnswer).what).toBe(
      "The disbursement service did not answer. Lending has recorded no loan.",
    );
  });

  /** Scenario: An answer that did not agree in the console. */
  it("says core banking’s answer did not agree, that no funds were requested, and that a retry cannot succeed until it is corrected", () => {
    const failure = describeFailure(coreDidNotAgree);

    expect(failure.what).toBe(
      "Core banking's answer did not agree with the booking, so no funds were requested. Lending has recorded no loan.",
    );
    expect(failure.retry).toBe(
      "Retrying is safe, but it cannot succeed until core banking's answer is corrected: the same request gets the same answer.",
    );
  });

  it("says the same of the disbursement service, without saying that no funds were requested", () => {
    const failure = describeFailure(disbursementDidNotAgree);

    expect(failure.what).toBe(
      "The disbursement service's answer did not agree with the booking. Lending has recorded no loan.",
    );
    expect(failure.retry).toMatch(
      /cannot succeed until the disbursement service's answer is corrected/,
    );
    expect(failure.what).not.toMatch(/no funds were requested/);
  });

  it("never says that a service whose answer did not agree did not answer", () => {
    for (const failure of [coreDidNotAgree, disbursementDidNotAgree]) {
      const described = describeFailure(failure);
      expect(`${described.what} ${described.retry}`).not.toMatch(
        /did not answer/,
      );
    }
  });

  it("is marked simulated only when the service that failed was a simulated one", () => {
    expect(
      describeFailure({ ...coreDidNotAnswer, mode: "live" }).simulated,
    ).toBe(false);
  });

  /** Scenario: A failed booking in the console (after the retry). */
  it("puts the failure of a booked loan as an earlier attempt", () => {
    expect(earlierAttemptText(coreDidNotAnswer)).toBe(
      "An earlier attempt failed because core banking did not answer.",
    );
    expect(earlierAttemptText(disbursementDidNotAnswer)).toBe(
      "An earlier attempt failed because the disbursement service did not answer.",
    );
    expect(earlierAttemptText(coreDidNotAgree)).toBe(
      "An earlier attempt failed because core banking's answer did not agree with the booking.",
    );
  });
});

describe("describeLoan", () => {
  /** Scenario: Booking in the console. */
  it("shows Maria Santos’s loan: the reference, interest of ₱43,200.00 and 24 instalments of ₱8,050.00", () => {
    const loan = describeLoan(mariaLoan);

    expect(loan).toMatchObject({
      reference: "LN-000001",
      provider: "simulated-core-banking",
      simulated: true,
      terms: "₱150,000.00 over 24 months at 1.20% a month",
      interest: "₱43,200.00",
      total: "₱193,200.00",
      instalments: "24 instalments",
      lastInstalmentNote: null,
    });
    expect(loan.rows).toHaveLength(24);
    expect(new Set(loan.rows.map((row) => row.amount))).toEqual(
      new Set(["₱8,050.00"]),
    );
    expect(loan.rows[0]).toMatchObject({
      number: 1,
      principal: "₱6,250.00",
      interest: "₱1,800.00",
      amount: "₱8,050.00",
      differs: false,
    });
    expect(loan.rows.some((row) => row.differs)).toBe(false);
  });

  /** Scenario: A schedule whose last instalment differs. */
  it("shows all 36 of Joel Reyes’s instalments, marks the last, and says why it differs", () => {
    const loan = describeLoan(joelLoan);

    expect(loan.interest).toBe("₱69,120.00");
    expect(loan.total).toBe("₱189,120.00");
    expect(loan.instalments).toBe("36 instalments");
    expect(loan.rows).toHaveLength(36);
    expect(loan.rows.slice(0, 35).map((row) => row.amount)).toEqual(
      Array.from({ length: 35 }, () => "₱5,253.33"),
    );
    expect(loan.rows[35]).toMatchObject({
      number: 36,
      principal: "₱3,333.45",
      interest: "₱1,920.00",
      amount: "₱5,253.45",
      differs: true,
    });
    expect(loan.rows.filter((row) => row.differs)).toHaveLength(1);
    expect(loan.lastInstalmentNote).toMatch(
      /^The last instalment takes what is left after rounding/,
    );
  });

  it("shows the figures the API returned and adds none up itself", () => {
    // A loan whose total is not the sum of what is shown stays as returned:
    // the console is not where a schedule is checked.
    const loan = describeLoan({
      ...mariaLoan,
      totalRepayableCentavos: 1,
      interestCentavos: 2,
    });

    expect([loan.total, loan.interest]).toEqual(["₱0.01", "₱0.02"]);
  });

  it("is not marked simulated when the provider was not", () => {
    expect(
      describeLoan({
        ...mariaLoan,
        provider: { provider: "a-real-core", mode: "live" },
      }).simulated,
    ).toBe(false);
  });

  it("shows a single instalment without calling it different", () => {
    const loan = describeLoan({
      ...mariaLoan,
      tenorMonths: 1,
      schedule: [mariaLoan.schedule[0]],
    });

    expect(loan.instalments).toBe("1 instalment");
    expect(loan.lastInstalmentNote).toBeNull();
  });
});

describe("describeDisbursement", () => {
  it("shows what was released, by whom, and marks it simulated", () => {
    expect(describeDisbursement(mariaDisbursement)).toEqual({
      reference: "DSB-000001",
      provider: "simulated-disbursement",
      simulated: true,
      amount: "₱150,000.00",
      releasedAt: expect.any(String),
    });
  });
});

describe("describeDisbursement, in edition 2.0", () => {
  /** Scenario: The receiving account on a booked loan. */
  it("says which account the funds were released to, by its last four characters", () => {
    expect(
      describeDisbursement({
        ...mariaDisbursement,
        receivingAccountReference: "SAV-10004821",
      }),
    ).toEqual({
      reference: "DSB-000001",
      provider: "simulated-disbursement",
      simulated: true,
      amount: "₱150,000.00",
      releasedAt: expect.any(String),
      releasedTo: "Released to the savings account ending 4821",
    });
  });

  it("a release of edition 1.0 has no such line", () => {
    expect(describeDisbursement(mariaDisbursement)).not.toHaveProperty(
      "releasedTo",
    );
  });
});

describe("bookingNotice", () => {
  /** Scenario: A refused booking act is explained. */
  it("says an act could not be taken because the application has changed", () => {
    expect(bookingNotice("refused", NO_BOOKING_ACTIONS)).toEqual({
      tone: "bad",
      text: "The action could not be taken because the application has changed, or no longer allows it. This page shows it as it is now.",
    });
  });

  it("gives the reason the API states now: the caller’s own booking", () => {
    expect(bookingNotice("refused", ownBooking)?.text).toBe(
      "The action was not taken. You submitted this booking, so someone else has to check it.",
    );
  });

  it("says when too many requests were made, and to try again, not that the application changed", () => {
    expect(bookingNotice("busy", mayCheck)?.text).toBe(
      "The action was not taken: too many requests were made in a short time. Wait a minute and try again.",
    );
  });

  it("says when the lending service failed, and that a check or a retry can be made again safely", () => {
    expect(bookingNotice("failed", mayCheck)?.text).toMatch(
      /failed while taking the action.*checked or retried again safely/,
    );
  });

  it("says when it is not known whether the act was taken", () => {
    expect(bookingNotice("unreachable", mayCheck)?.text).toMatch(
      /did not answer, so it is not known whether the action was taken/,
    );
  });

  it.each(["done", "booked", "1", "", undefined, "own-booking"])(
    "says nothing for %j: an address cannot claim that an act worked, or name a reason",
    (value) => {
      expect(bookingNotice(value, ownBooking)).toBeNull();
    },
  );

  it("tells a refusal from a failure by the status the API answered with", () => {
    expect(bookingProblemOf({ status: 409 })).toBe("refused");
    expect(bookingProblemOf({ status: 403 })).toBe("refused");
    expect(bookingProblemOf({ status: 429 })).toBe("busy");
    expect(bookingProblemOf({ status: 500 })).toBe("failed");
  });
});

describe("describeBookingItem", () => {
  /** Scenario: The Bookings list in the console. */
  it("shows an approved application’s terms, and that it is not yet submitted for booking", () => {
    expect(describeBookingItem(mariaApprovedItem)).toEqual({
      terms: "₱150,000.00 over 24 months at 1.20% a month",
      standing: "Not yet submitted for booking",
      changed: expect.any(String),
    });
  });

  it("says who submitted a booking that awaits its check", () => {
    expect(
      describeBookingItem({
        ...mariaApprovedItem,
        status: "BOOKING_PENDING_CHECK",
        booking: mariaPending,
      }).standing,
    ).toBe("Submitted by Marco Bautista, awaiting its check");
  });

  it("says what failed, and that it can be retried", () => {
    expect(
      describeBookingItem({
        ...mariaApprovedItem,
        status: "BOOKING_FAILED",
        booking: mariaFailed,
      }).standing,
    ).toBe("Core banking did not answer; can be retried");
  });

  it("says who submitted and who checked a booked loan, not that it failed once", () => {
    expect(
      describeBookingItem({
        ...mariaApprovedItem,
        status: "BOOKED",
        booking: mariaBookedOnRetry,
      }).standing,
    ).toBe("Submitted by Marco Bautista, checked by Ella Reyes");
  });

  it("shows a dash where there are no approved terms", () => {
    expect(
      describeBookingItem({ ...mariaApprovedItem, approvedTerms: null }).terms,
    ).toBe("—");
  });
});
