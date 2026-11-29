// @vitest-environment jsdom
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReviewReason } from "@/lib/review";
import type { RecommendFormInput, ReviewFormState } from "@/lib/review-form";
import {
  aboveAuthority,
  aboveAuthorityEscalated,
  joelCounterOffer,
  NO_REVIEW,
  officerMayRecommend,
  ownRecommendation,
  rafaelEscalatedAndApproved,
  withinAuthority,
} from "@/test-support/review";
import { ReviewCard } from "./review-card";
import {
  ApproverActForm,
  RecommendForm,
  type ReviewFormAction,
} from "./review-forms";

// A link is an anchor here: the tests are about what the page says and
// sends, not about how Next.js moves between pages.
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

/**
 * The review forms in a simulated browser, with JavaScript on: what
 * react-hook-form checks before anything is sent, and the form rebuilt from
 * the server's answer.
 *
 * Spec: openspec/specs/referral-review/spec.md, "Console recommendation" and
 * "Console approvals".
 */

const REASONS: ReviewReason[] = [
  {
    code: "RV-INCOME-VERIFIED",
    text: "Verified income supports different terms.",
  },
  {
    code: "RV-AFFORDABILITY",
    text: "Repayment capacity is weaker than the figures show.",
  },
];
const APP = "a7a3e776-f516-411b-afbb-c3db348cadc2";
/** The system's recommended terms for Joel Reyes. */
const fromTheSystem: RecommendFormInput = {
  outcome: "APPROVE",
  amount: "100,000.00",
  tenorMonths: "36",
  reasonCode: "",
  rationale: "",
};

/**
 * An action that accepts what it is sent and changes nothing on the page.
 * It must answer: React holds back later form actions while an earlier one
 * is still running.
 */
const acceptingAction = () =>
  vi.fn<ReviewFormAction>((state) => Promise.resolve(state));
const answering = (answer: Partial<ReviewFormState>) =>
  vi.fn<ReviewFormAction>((state, formData) =>
    Promise.resolve({
      attempt: state.attempt + 1,
      message: null,
      fieldErrors: {},
      values: Object.fromEntries(
        [...formData.entries()].filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
      ...answer,
    }),
  );
const field = <Element extends HTMLElement = HTMLInputElement>(label: RegExp) =>
  screen.getByLabelText<Element>(label);
const posted = (action: ReturnType<typeof acceptingAction>) =>
  action.mock.calls[0][1];

afterEach(cleanup);

describe("RecommendForm", () => {
  const renderForm = (action: ReviewFormAction) =>
    render(
      <RecommendForm
        action={action}
        initial={fromTheSystem}
        reasons={REASONS}
        backHref={`/applications/${APP}`}
      />,
    );

  /** Scenario: The form starts from the system's recommended terms. */
  it("starts from the system's recommended terms, as an approval, with no reason chosen", () => {
    renderForm(acceptingAction());

    expect(field(/^Amount/).value).toBe("100,000.00");
    expect(field(/^Tenor/).value).toBe("36");
    expect(field(/^Approval/).checked).toBe(true);
    expect(field<HTMLSelectElement>(/^Reason/).value).toBe("");
    expect(
      within(field<HTMLSelectElement>(/^Reason/)).getAllByRole("option"),
    ).toHaveLength(3);
  });

  /** Scenario: Recommending a counter-offer in the console. */
  it("sends a counter-offer with its reason and rationale to the action, as typed", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    renderForm(action);

    await user.clear(field(/^Amount/));
    await user.type(field(/^Amount/), "120,000");
    await user.selectOptions(field(/^Reason/), "RV-INCOME-VERIFIED");
    await user.type(
      field(/^Rationale/),
      "Six months of payslips show a steady income.",
    );
    await user.click(
      screen.getByRole("button", { name: "Send the recommendation" }),
    );

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const data = posted(action);
    expect(data.get("outcome")).toBe("APPROVE");
    expect(data.get("amount")).toBe("120,000");
    expect(data.get("tenorMonths")).toBe("36");
    expect(data.get("reasonCode")).toBe("RV-INCOME-VERIFIED");
    expect(data.get("rationale")).toBe(
      "Six months of payslips show a steady income.",
    );
  });

  it("points out a malformed amount at its field and sends nothing", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    renderForm(action);

    await user.clear(field(/^Amount/));
    await user.type(field(/^Amount/), "120k");
    await user.click(
      screen.getByRole("button", { name: "Send the recommendation" }),
    );

    expect(
      await screen.findByText("Enter an amount in pesos, for example 120,000."),
    ).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
    expect(field(/^Amount/).value).toBe("120k");
  });

  it("hides the terms for a decline, and still sends the form", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    renderForm(action);

    await user.click(field(/^Decline/));
    expect(field(/^Amount/).closest("[hidden]")).not.toBeNull();
    await user.selectOptions(field(/^Reason/), "RV-AFFORDABILITY");
    await user.type(field(/^Rationale/), "Obligations were understated.");
    await user.click(
      screen.getByRole("button", { name: "Send the recommendation" }),
    );

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(posted(action).get("outcome")).toBe("DECLINE");
  });

  /** Scenario: An override without a reason is explained. */
  it("shows the server's explanation of an override without a reason, beside what was typed", async () => {
    const user = userEvent.setup();
    const action = answering({
      message:
        "A reason and a rationale are needed, because this differs from the system's recommendation.",
      fieldErrors: {
        reasonCode: "A reason code is required.",
        rationale: "A rationale of 10 to 500 characters is required.",
      },
    });
    renderForm(action);

    await user.clear(field(/^Amount/));
    await user.type(field(/^Amount/), "120,000");
    await user.click(
      screen.getByRole("button", { name: "Send the recommendation" }),
    );

    expect((await screen.findByTestId("form-message")).textContent).toBe(
      "A reason and a rationale are needed, because this differs from the system's recommendation.",
    );
    expect(screen.getByTestId("reasonCode-error").textContent).toBe(
      "A reason code is required.",
    );
    expect(screen.getByTestId("rationale-error").textContent).toBe(
      "A rationale of 10 to 500 characters is required.",
    );
    // What was typed is still there to complete.
    expect(field(/^Amount/).value).toBe("120,000");
  });

  it("drops the server's earlier word once the browser itself finds a fault: the field says what is wrong, and the request is not sent", async () => {
    const user = userEvent.setup();
    const action = answering({
      message:
        "A reason and a rationale are needed, because this differs from the system's recommendation.",
      fieldErrors: { reasonCode: "A reason code is required." },
    });
    renderForm(action);
    await user.clear(field(/^Amount/));
    await user.type(field(/^Amount/), "120,000");
    await user.click(
      screen.getByRole("button", { name: "Send the recommendation" }),
    );
    await screen.findByTestId("form-message");

    // A reason is now chosen, and the rationale is too short to send.
    await user.selectOptions(field(/^Reason/), "RV-INCOME-VERIFIED");
    await user.type(field(/^Rationale/), "too short");
    await user.click(
      screen.getByRole("button", { name: "Send the recommendation" }),
    );

    expect((await screen.findByTestId("rationale-error")).textContent).toBe(
      "Write at least 10 characters.",
    );
    expect(screen.queryByTestId("form-message")).toBeNull();
    expect(action).toHaveBeenCalledTimes(1);

    // Putting the field right does not bring the earlier word back:
    // nothing has been sent since.
    await user.type(field(/^Rationale/), ", now long enough to be a rationale");
    await waitFor(() =>
      expect(screen.queryByTestId("rationale-error")).toBeNull(),
    );
    expect(screen.queryByTestId("form-message")).toBeNull();
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("stops a recommendation of nothing in the browser: an amount of 0 and a tenor of 0 are said in words, and nothing is sent", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    renderForm(action);

    await user.clear(field(/^Amount/));
    await user.type(field(/^Amount/), "0");
    await user.clear(field(/^Tenor/));
    await user.type(field(/^Tenor/), "0");
    await user.click(
      screen.getByRole("button", { name: "Send the recommendation" }),
    );

    expect((await screen.findByTestId("amount-error")).textContent).toBe(
      "Enter an amount above zero.",
    );
    expect(screen.getByTestId("tenorMonths-error").textContent).toBe(
      "Enter a tenor of at least one month.",
    );
    expect(action).not.toHaveBeenCalled();
  });

  it("offers the way back to the application", () => {
    renderForm(acceptingAction());

    expect(
      screen
        .getByRole("link", { name: "Back to the application" })
        .getAttribute("href"),
    ).toBe(`/applications/${APP}`);
  });
});

describe("ApproverActForm", () => {
  const renderForm = (
    act: "approve" | "decline" | "return" | "escalate",
    action: ReviewFormAction,
  ) =>
    render(
      <ApproverActForm
        act={act}
        action={action}
        reasons={REASONS}
        backHref={`/applications/${APP}`}
      />,
    );

  /** Scenario: Approving in the console. */
  it("approves with one button and no fields", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    renderForm("approve", action);

    expect(screen.queryByLabelText(/^Reason/)).toBeNull();
    expect(screen.queryByLabelText(/^Note/)).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Confirm and approve" }),
    );

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  });

  /** Scenario: Above authority in the console. */
  it("escalates with one button and no fields", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    renderForm("escalate", action);

    await user.click(
      screen.getByRole("button", { name: "Confirm and escalate" }),
    );

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  });

  /** Scenario: Declining in the console needs a reason. */
  it("does not send a decline with no reason and no note, and says what is missing", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    renderForm("decline", action);

    await user.click(
      screen.getByRole("button", { name: "Confirm and decline" }),
    );

    expect(await screen.findByText("Choose a reason.")).toBeTruthy();
    expect(screen.getByText("Write at least 10 characters.")).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
  });

  it("sends a decline once it has a reason and a note", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    renderForm("decline", action);

    await user.selectOptions(field(/^Reason/), "RV-AFFORDABILITY");
    await user.type(field(/^Note/), "Obligations were understated.");
    await user.click(
      screen.getByRole("button", { name: "Confirm and decline" }),
    );

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(posted(action).get("reasonCode")).toBe("RV-AFFORDABILITY");
    expect(posted(action).get("note")).toBe("Obligations were understated.");
  });

  /** Scenario: Returning in the console. */
  it("needs a note to return, and asks for no reason", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    renderForm("return", action);

    expect(screen.queryByLabelText(/^Reason/)).toBeNull();
    await user.type(field(/^Note/), "too short");
    await user.click(
      screen.getByRole("button", { name: "Confirm and return" }),
    );
    expect(
      await screen.findByText("Write at least 10 characters."),
    ).toBeTruthy();
    expect(action).not.toHaveBeenCalled();

    await user.clear(field(/^Note/));
    await user.type(field(/^Note/), "Please confirm the employment date.");
    await user.click(
      screen.getByRole("button", { name: "Confirm and return" }),
    );

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(posted(action).get("note")).toBe(
      "Please confirm the employment date.",
    );
  });
});

describe("ReviewCard", () => {
  const card = (props: Partial<Parameters<typeof ReviewCard>[0]>) =>
    render(
      <ReviewCard
        applicationId={APP}
        approvedTerms={null}
        recommendation={null}
        recommendationCount={0}
        review={NO_REVIEW}
        {...props}
      />,
    );
  const links = () =>
    screen.queryAllByRole("link").map((link) => link.textContent);

  /** Scenario: Nothing to recommend on. */
  it("draws nothing when there is nothing to show and nothing to do", () => {
    const { container } = card({});

    expect(container.textContent).toBe("");
  });

  it("offers a loan officer Recommend on a referral", () => {
    card({ review: officerMayRecommend });

    expect(links()).toEqual(["Recommend"]);
    expect(
      screen.getByRole("link", { name: "Recommend" }).getAttribute("href"),
    ).toBe(`/applications/${APP}/recommend`);
  });

  /** Scenario: Recommending a counter-offer in the console. */
  it("shows the recommendation: the terms, that it is a counter-offer and an override, the reason and the rationale", () => {
    card({ recommendation: joelCounterOffer, recommendationCount: 1 });

    const shown = screen.getByTestId("recommendation").textContent ?? "";
    expect(screen.getByTestId("recommendation-what").textContent).toBe(
      "Approval at ₱120,000.00 over 36 months",
    );
    expect(shown).toContain("Counter-offer");
    expect(shown).toContain("Override");
    expect(shown).toContain("Verified income supports different terms.");
    expect(shown).toContain("Six months of payslips show a steady income.");
    expect(shown).toContain("Made by Paolo Tan");
    expect(screen.getByTestId("recommendation-ending").textContent).toBe(
      "Awaiting an approver.",
    );
    // Nothing to do for a loan officer once it is sent.
    expect(links()).toEqual([]);
  });

  /** Scenario: Approving in the console. */
  it("offers an approver within authority the three acts, with the amount against the limit", () => {
    card({
      recommendation: joelCounterOffer,
      recommendationCount: 1,
      review: withinAuthority,
    });

    expect(links()).toEqual([
      "Approve",
      "Decline",
      "Return to the loan officer",
    ]);
    expect(screen.getByTestId("review-authority").textContent).toBe(
      "₱120,000.00 against your authority of ₱1,000,000.00.",
    );
    expect(screen.queryByTestId("review-blocked")).toBeNull();
  });

  /** Scenario: Above authority in the console. */
  it("tells an approver the amount is above his authority, and offers Escalate and Return only", () => {
    card({
      recommendation: joelCounterOffer,
      recommendationCount: 1,
      review: aboveAuthority,
    });

    expect(screen.getByTestId("review-blocked").textContent).toBe(
      "₱300,000.00 is above your authority of ₱250,000.00. You can escalate it, or return it to the loan officer.",
    );
    expect(links()).toEqual(["Escalate", "Return to the loan officer"]);
  });

  it("offers only Return once the case is escalated", () => {
    card({
      recommendation: joelCounterOffer,
      recommendationCount: 1,
      review: aboveAuthorityEscalated,
    });

    expect(links()).toEqual(["Return to the loan officer"]);
  });

  it("tells the maker of the recommendation why nothing is offered", () => {
    card({
      recommendation: joelCounterOffer,
      recommendationCount: 1,
      review: ownRecommendation,
    });

    expect(screen.getByTestId("review-blocked").textContent).toBe(
      "You made this recommendation, so someone else has to act on it.",
    );
    expect(links()).toEqual([]);
  });

  it("shows the approved terms, and who escalated and who approved", () => {
    card({
      approvedTerms: {
        amountCentavos: 30_000_000,
        tenorMonths: 36,
        monthlyRateBp: 140,
        grade: "B",
      },
      recommendation: rafaelEscalatedAndApproved,
      recommendationCount: 1,
    });

    expect(screen.getByTestId("approved-terms").textContent).toBe(
      "₱300,000.00 over 36 months at 1.40% a month (grade B)",
    );
    const shown = screen.getByTestId("recommendation").textContent ?? "";
    expect(shown).toContain("Escalated by Ben Castro");
    expect(shown).toContain("Approved by Rina Aquino");
  });

  it("shows the approved terms of an automatic approval, which has no recommendation", () => {
    card({
      approvedTerms: {
        amountCentavos: 15_000_000,
        tenorMonths: 24,
        monthlyRateBp: 120,
        grade: "A",
      },
    });

    expect(screen.getByTestId("approved-terms").textContent).toBe(
      "₱150,000.00 over 24 months at 1.20% a month (grade A)",
    );
    expect(screen.queryByTestId("recommendation")).toBeNull();
  });

  it("says which recommendation this is when a case has been returned and recommended again", () => {
    card({
      recommendation: { ...joelCounterOffer, sequence: 2 },
      recommendationCount: 2,
    });

    expect(screen.getByTestId("recommendation").textContent).toContain(
      "This is recommendation 2 of 2.",
    );
  });
});
