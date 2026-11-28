// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type ApplicationFormInput,
  type ApplicationFormState,
  EMPTY_FORM,
} from "@/lib/application-form";
import type { Product } from "@/lib/applications";
import {
  ApplicationForm,
  type ApplicationFormAction,
} from "./application-form";

/**
 * The form in a simulated browser, with JavaScript on. This is the part the
 * scripted walk cannot see: react-hook-form checking what was typed before
 * the form is sent, and the form being rebuilt from the server's answer.
 */

const personalLoan: Product = {
  code: "PL",
  name: "Personal Loan",
  minAmountCentavos: 2_000_000,
  maxAmountCentavos: 50_000_000,
  minTenorMonths: 6,
  maxTenorMonths: 36,
  autoApprovalLimitCentavos: 30_000_000,
  monthlyRateBpByGrade: { A: 120, B: 140, C: 160 },
};

/** Maria Santos chosen: income and obligations on file, the rest empty. */
const forMaria: ApplicationFormInput = {
  ...EMPTY_FORM,
  declaredMonthlyIncome: "78,000.00",
  monthlyObligations: "12,000.00",
};

/**
 * An action that accepts what it is sent and changes nothing on the page.
 * (In the console a successful action ends in a redirect.) It must answer:
 * React holds back later form actions while an earlier one is still
 * running, so an action that never answered would stall every test after it.
 */
const acceptingAction = () =>
  vi.fn<ApplicationFormAction>((state) => Promise.resolve(state));

const field = (label: RegExp) => screen.getByLabelText<HTMLInputElement>(label);
const posted = (action: ReturnType<typeof acceptingAction>, call = 0) =>
  action.mock.calls[call][1];

afterEach(() => {
  cleanup();
});

describe("ApplicationForm, new application", () => {
  it("starts with what is on file for the applicant", () => {
    render(
      <ApplicationForm
        action={acceptingAction()}
        initial={forMaria}
        product={personalLoan}
        mode="new"
      />,
    );

    expect(field(/^Amount/).value).toBe("");
    expect(field(/^Tenor/).value).toBe("");
    expect(field(/^Declared monthly income/).value).toBe("78,000.00");
    expect(field(/^Monthly obligations/).value).toBe("12,000.00");
    expect(field(/^Credit bureau check/).checked).toBe(false);
  });

  it("states the product's limits beside the amount and the tenor", () => {
    render(
      <ApplicationForm
        action={acceptingAction()}
        initial={forMaria}
        product={personalLoan}
        mode="new"
      />,
    );

    expect(
      screen.getByText("Between ₱20,000.00 and ₱500,000.00."),
    ).toBeTruthy();
    expect(screen.getByText("6 to 36 months.")).toBeTruthy();
  });

  it("points out a malformed amount at its field and sends nothing", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    render(
      <ApplicationForm
        action={action}
        initial={forMaria}
        product={personalLoan}
        mode="new"
      />,
    );

    await user.type(field(/^Amount/), "150k");
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    expect(
      await screen.findByText(
        "Enter an amount in pesos, for example 150,000 or 150,000.50.",
      ),
    ).toBeTruthy();
    expect(screen.getByTestId("requestedAmount-error")).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
    // What was typed is still there to correct.
    expect(field(/^Amount/).value).toBe("150k");
  });

  it("sends a well-formed form to the action exactly as typed", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    render(
      <ApplicationForm
        action={action}
        initial={forMaria}
        product={personalLoan}
        mode="new"
      />,
    );

    await user.type(field(/^Amount/), "150,000");
    await user.type(field(/^Tenor/), "24");
    await user.click(field(/^Credit bureau check/));
    await user.click(field(/^Data processing/));
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const data = posted(action);
    expect(data.get("requestedAmount")).toBe("150,000");
    expect(data.get("requestedTenorMonths")).toBe("24");
    expect(data.get("declaredMonthlyIncome")).toBe("78,000.00");
    expect(data.get("monthlyObligations")).toBe("12,000.00");
    expect(data.has("consentCreditBureau")).toBe(true);
    expect(data.has("consentDataProcessing")).toBe(true);
    // Not ticked, so not posted.
    expect(data.has("consentTerms")).toBe(false);
  });

  it("sends the form in a browser, which ignores a submit asked for while it is still dispatching one", async () => {
    // What a real browser does and this simulated one does not: until the
    // submit event has been dispatched and the promises it started have
    // run, a call to requestSubmit on the same form does nothing at all.
    // Asked for at that moment, the form was never sent, and nothing said
    // so. Here that rule is put in place by hand.
    const real = HTMLFormElement.prototype.requestSubmit;
    let dispatching = false;
    const noteDispatch = () => {
      dispatching = true;
      setTimeout(() => {
        dispatching = false;
      }, 0);
    };
    document.addEventListener("submit", noteDispatch, true);
    HTMLFormElement.prototype.requestSubmit = function (submitter) {
      if (!dispatching) real.call(this, submitter);
    };
    try {
      const user = userEvent.setup();
      const action = acceptingAction();
      render(
        <ApplicationForm
          action={action}
          initial={forMaria}
          product={personalLoan}
          mode="new"
        />,
      );

      await user.type(field(/^Amount/), "150,000");
      await user.type(field(/^Tenor/), "24");
      await user.click(screen.getByRole("button", { name: "Save draft" }));

      await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
      expect(posted(action).get("requestedAmount")).toBe("150,000");
    } finally {
      HTMLFormElement.prototype.requestSubmit = real;
      document.removeEventListener("submit", noteDispatch, true);
    }
  });

  it("sends the form once when the button is pressed twice in quick succession", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    render(
      <ApplicationForm
        action={action}
        initial={forMaria}
        product={personalLoan}
        mode="new"
      />,
    );
    await user.type(field(/^Amount/), "150,000");
    const save = screen.getByRole("button", { name: "Save draft" });

    // Two presses before the check of the first has finished.
    fireEvent.click(save);
    fireEvent.click(save);

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    // Given time, a second request would have shown up by now.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("lets a corrected form through after a first attempt was held back", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    render(
      <ApplicationForm
        action={action}
        initial={forMaria}
        product={personalLoan}
        mode="new"
      />,
    );

    await user.type(field(/^Tenor/), "two years");
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await screen.findByText("Enter a whole number of months, for example 24.");
    expect(action).not.toHaveBeenCalled();

    await user.clear(field(/^Tenor/));
    await user.type(field(/^Tenor/), "24");
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(posted(action).get("requestedTenorMonths")).toBe("24");
  });

  it("shows what the server refused at its field, and keeps what was typed", async () => {
    const user = userEvent.setup();
    const typed: ApplicationFormInput = {
      ...forMaria,
      requestedAmount: "600,000",
      requestedTenorMonths: "24",
    };
    const refusal: ApplicationFormState = {
      attempt: 1,
      message: "Some values are outside what this product allows.",
      fieldErrors: {
        requestedAmount:
          "The amount must be between ₱20,000.00 and ₱500,000.00.",
      },
      values: typed,
    };
    const action = vi.fn<ApplicationFormAction>(() => Promise.resolve(refusal));
    render(
      <ApplicationForm
        action={action}
        initial={forMaria}
        product={personalLoan}
        mode="new"
      />,
    );

    await user.type(field(/^Amount/), "600,000");
    await user.type(field(/^Tenor/), "24");
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    expect(
      await screen.findByText(
        "The amount must be between ₱20,000.00 and ₱500,000.00.",
      ),
    ).toBeTruthy();
    expect(screen.getByTestId("form-message").textContent).toBe(
      "Some values are outside what this product allows.",
    );
    expect(field(/^Amount/).value).toBe("600,000");
    expect(field(/^Tenor/).value).toBe("24");
    expect(field(/^Declared monthly income/).value).toBe("78,000.00");
  });

  it("drops the server's message for a field once the officer changes it", async () => {
    const user = userEvent.setup();
    const refusal: ApplicationFormState = {
      attempt: 1,
      message: "Some values are outside what this product allows.",
      fieldErrors: {
        requestedAmount: "The amount must be between the limits.",
      },
      values: { ...forMaria, requestedAmount: "600,000" },
    };
    const action = vi.fn<ApplicationFormAction>(() => Promise.resolve(refusal));
    render(
      <ApplicationForm
        action={action}
        initial={forMaria}
        product={personalLoan}
        mode="new"
      />,
    );
    await user.type(field(/^Amount/), "600,000");
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await screen.findByTestId("requestedAmount-error");

    await user.clear(field(/^Amount/));
    await user.type(field(/^Amount/), "400,000");

    expect(screen.queryByTestId("requestedAmount-error")).toBeNull();
  });
});

describe("ApplicationForm, a draft", () => {
  const draft: ApplicationFormInput = {
    requestedAmount: "150,000.00",
    requestedTenorMonths: "24",
    declaredMonthlyIncome: "78,000.00",
    monthlyObligations: "12,000.00",
    consentCreditBureau: true,
    consentDataProcessing: true,
    consentTerms: true,
  };

  it("shows the draft as stored", () => {
    render(
      <ApplicationForm
        action={acceptingAction()}
        initial={draft}
        product={personalLoan}
        mode="draft"
      />,
    );

    expect(field(/^Amount/).value).toBe("150,000.00");
    expect(field(/^Tenor/).value).toBe("24");
    expect(field(/^Terms and conditions/).checked).toBe(true);
  });

  it("tells the action which button was pressed", async () => {
    const user = userEvent.setup();
    const save = acceptingAction();
    const first = render(
      <ApplicationForm
        action={save}
        initial={draft}
        product={personalLoan}
        mode="draft"
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(posted(save).get("intent")).toBe("save");
    first.unmount();

    const review = acceptingAction();
    render(
      <ApplicationForm
        action={review}
        initial={draft}
        product={personalLoan}
        mode="draft"
      />,
    );
    await user.click(
      screen.getByRole("button", { name: "Submit application" }),
    );
    await waitFor(() => expect(review).toHaveBeenCalledTimes(1));
    expect(posted(review).get("intent")).toBe("review");
  });

  it("holds back Submit application, too, when a value is malformed", async () => {
    const user = userEvent.setup();
    const action = acceptingAction();
    render(
      <ApplicationForm
        action={action}
        initial={draft}
        product={personalLoan}
        mode="draft"
      />,
    );

    await user.clear(field(/^Amount/));
    await user.type(field(/^Amount/), "1,50");
    await user.click(
      screen.getByRole("button", { name: "Submit application" }),
    );

    await screen.findByTestId("requestedAmount-error");
    expect(action).not.toHaveBeenCalled();
  });
});
