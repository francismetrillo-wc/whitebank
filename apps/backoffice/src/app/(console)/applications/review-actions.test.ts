import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProblem } from "@/lib/problems";
import { INITIAL_REVIEW_FORM_STATE } from "@/lib/review-form";

// The actions' collaborators are replaced: the API (called as the signed-in
// user) and Next.js's redirect, which works by throwing.
const callApiAsUser = vi.fn();
class Redirected extends Error {}
const redirect = vi.fn((path: string) => {
  throw new Redirected(path);
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ callApiAsUser }));
vi.mock("next/navigation", () => ({ redirect }));

const { approverAction, recommendAction } = await import("./review-actions");

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

/** An application id, as the API issues them. */
const APP = "a7a3e776-f516-411b-afbb-c3db348cadc2";
const PAGE = `/applications/${APP}`;
const START = INITIAL_REVIEW_FORM_STATE;

const counterOffer = {
  outcome: "APPROVE",
  amount: "120,000",
  tenorMonths: "36",
  reasonCode: "RV-INCOME-VERIFIED",
  rationale: "Six months of payslips show a steady income.",
};
const declining = {
  reasonCode: "RV-AFFORDABILITY",
  note: "Obligations were understated.",
};
const problem = (status: number, type: string, errors?: object[]) =>
  new ApiProblem({ type, title: "Refused", status, ...(errors ? { errors } : {}) } as never);

beforeEach(() => {
  vi.clearAllMocks();
});

/** Spec: openspec/specs/referral-review/spec.md, "Console recommendation". */
describe("recommendAction", () => {
  /** Scenario: Recommending a counter-offer in the console. */
  it("sends the recommendation in centavos, then shows the application", async () => {
    callApiAsUser.mockResolvedValue({ id: APP, status: "RECOMMENDED" });

    await expect(
      recommendAction(APP, START, form(counterOffer)),
    ).rejects.toThrow(PAGE);

    expect(callApiAsUser).toHaveBeenCalledTimes(1);
    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/applications/${APP}/recommendation`,
      {
        method: "POST",
        body: {
          outcome: "APPROVE",
          amountCentavos: 12_000_000,
          tenorMonths: 36,
          reasonCode: "RV-INCOME-VERIFIED",
          rationale: "Six months of payslips show a steady income.",
        },
      },
    );
    // The address says nothing about the act: the page shows its result.
    expect(redirect).toHaveBeenCalledWith(PAGE);
  });

  it("sends a decline with no terms", async () => {
    callApiAsUser.mockResolvedValue({});

    await expect(
      recommendAction(APP, START, form({ ...counterOffer, outcome: "DECLINE" })),
    ).rejects.toThrow(PAGE);

    expect(callApiAsUser.mock.calls[0][1].body).toEqual({
      outcome: "DECLINE",
      reasonCode: "RV-INCOME-VERIFIED",
      rationale: "Six months of payslips show a steady income.",
    });
  });

  it("catches what is not well formed, keeps what was typed, and sends nothing", async () => {
    const typed = { ...counterOffer, amount: "120k" };

    const state = await recommendAction(APP, START, form(typed));

    expect(state).toEqual({
      attempt: 1,
      message: "Some values are not valid.",
      fieldErrors: {
        amount: "Enter an amount in pesos, for example 120,000.",
      },
      values: typed,
    });
    expect(callApiAsUser).not.toHaveBeenCalled();
  });

  /** Scenario: An override without a reason is explained. */
  it("explains an override without a reason at the form, with what was typed", async () => {
    const typed = { ...counterOffer, reasonCode: "", rationale: "" };
    callApiAsUser.mockRejectedValue(
      problem(422, "/problems/override-reason-required", [
        { field: "reasonCode", messages: ["A reason code is required."] },
        {
          field: "rationale",
          messages: ["A rationale of 10 to 500 characters is required."],
        },
      ]),
    );

    const state = await recommendAction(APP, START, form(typed));

    expect(state).toEqual({
      attempt: 1,
      message:
        "A reason and a rationale are needed, because this differs from the system's recommendation.",
      fieldErrors: {
        reasonCode: "A reason code is required.",
        rationale: "A rationale of 10 to 500 characters is required.",
      },
      values: typed,
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("puts the API's refusal of the terms at the amount field", async () => {
    callApiAsUser.mockRejectedValue(
      problem(422, "/problems/terms-not-allowed", [
        {
          field: "amountCentavos",
          messages: [
            "The amount cannot be more than the ₱200,000.00 applied for.",
          ],
        },
      ]),
    );

    const state = await recommendAction(APP, START, form(counterOffer));

    expect(state.message).toBe("These terms cannot be recommended.");
    expect(state.fieldErrors).toEqual({
      amount: "The amount cannot be more than the ₱200,000.00 applied for.",
    });
  });

  it("shows the application, saying it has changed, when it can no longer be recommended on", async () => {
    callApiAsUser.mockRejectedValue(problem(409, "/problems/wrong-state"));

    await expect(
      recommendAction(APP, START, form(counterOffer)),
    ).rejects.toThrow(`${PAGE}?review=refused`);
  });

  it("does not claim to know what happened when the API cannot be reached", async () => {
    callApiAsUser.mockRejectedValue(new TypeError("fetch failed"));

    await expect(
      recommendAction(APP, START, form(counterOffer)),
    ).rejects.toThrow(`${PAGE}?review=unreachable`);
  });

  it.each(["..", "../auth/me", "not-an-id"])(
    "refuses an id of %j from the browser without calling the API",
    async (id) => {
      await expect(
        recommendAction(id, START, form(counterOffer)),
      ).rejects.toThrow("/");

      expect(redirect).toHaveBeenCalledWith("/");
      expect(callApiAsUser).not.toHaveBeenCalled();
    },
  );

  it("lets the redirect to sign-in through when the session has ended", async () => {
    callApiAsUser.mockRejectedValue(new Redirected("/sign-in"));

    await expect(
      recommendAction(APP, START, form(counterOffer)),
    ).rejects.toThrow("/sign-in");
    expect(redirect).not.toHaveBeenCalled();
  });
});

/** Spec: openspec/specs/referral-review/spec.md, "Console approvals". */
describe("approverAction", () => {
  /** Scenario: Approving in the console. */
  it("approves with a request that carries nothing, then shows the application", async () => {
    callApiAsUser.mockResolvedValue({ id: APP, status: "APPROVED" });

    await expect(
      approverAction(APP, "approve", START, form({})),
    ).rejects.toThrow(PAGE);

    expect(callApiAsUser).toHaveBeenCalledTimes(1);
    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/applications/${APP}/approve`,
      { method: "POST", body: undefined },
    );
    expect(redirect).toHaveBeenCalledWith(PAGE);
  });

  it("sends nothing typed with an approval, even if fields arrive", async () => {
    callApiAsUser.mockResolvedValue({});

    await expect(
      approverAction(APP, "approve", START, form({ amountCentavos: "1" })),
    ).rejects.toThrow(PAGE);

    expect(callApiAsUser.mock.calls[0][1].body).toBeUndefined();
  });

  /** Scenario: Above authority in the console. */
  it("escalates with a request that carries nothing", async () => {
    callApiAsUser.mockResolvedValue({ id: APP, status: "ESCALATED" });

    await expect(
      approverAction(APP, "escalate", START, form({})),
    ).rejects.toThrow(PAGE);

    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/applications/${APP}/escalate`,
      { method: "POST", body: undefined },
    );
  });

  /** Scenario: Declining in the console needs a reason. */
  it("does not send a decline with no reason and no note, and says what is missing", async () => {
    const state = await approverAction(
      APP,
      "decline",
      START,
      form({ reasonCode: "", note: "" }),
    );

    expect(state).toEqual({
      attempt: 1,
      message: "Some values are not valid.",
      fieldErrors: {
        reasonCode: "Choose a reason.",
        note: "Write at least 10 characters.",
      },
      values: { reasonCode: "", note: "" },
    });
    expect(callApiAsUser).not.toHaveBeenCalled();
  });

  it("sends a decline with its reason and note, then shows the application", async () => {
    callApiAsUser.mockResolvedValue({ id: APP, status: "DECLINED" });

    await expect(
      approverAction(APP, "decline", START, form(declining)),
    ).rejects.toThrow(PAGE);

    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/applications/${APP}/decline`,
      { method: "POST", body: declining },
    );
  });

  /** Scenario: Returning in the console. */
  it("sends a return with its note, and needs one", async () => {
    const tooShort = await approverAction(
      APP,
      "return",
      START,
      form({ note: "too short" }),
    );
    expect(tooShort.fieldErrors).toEqual({
      note: "Write at least 10 characters.",
    });
    expect(callApiAsUser).not.toHaveBeenCalled();

    callApiAsUser.mockResolvedValue({ id: APP, status: "REFERRED" });
    await expect(
      approverAction(
        APP,
        "return",
        START,
        form({ note: "Please confirm the employment date." }),
      ),
    ).rejects.toThrow(PAGE);

    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/applications/${APP}/return`,
      {
        method: "POST",
        body: { note: "Please confirm the employment date." },
      },
    );
  });

  /** Scenario: A refusal is explained. */
  it.each([
    [409, "/problems/wrong-state", "refused"],
    [403, "/problems/above-authority", "refused"],
    [403, "/problems/maker-checker", "refused"],
    [403, "/problems/not-permitted", "refused"],
    [500, "about:blank", "failed"],
  ])(
    "shows the application, saying only that the act did not go through, after a %d %s",
    async (status, type, why) => {
      callApiAsUser.mockRejectedValue(problem(status, type));

      await expect(
        approverAction(APP, "approve", START, form({})),
      ).rejects.toThrow(`${PAGE}?review=${why}`);
    },
  );

  it("leaves a 404 to the application's own page", async () => {
    callApiAsUser.mockRejectedValue(problem(404, "/problems/not-found"));

    await expect(
      approverAction(APP, "approve", START, form({})),
    ).rejects.toThrow(PAGE);
    expect(redirect).toHaveBeenCalledWith(PAGE);
  });

  it("explains the API's refusal of a decline's fields at the form", async () => {
    callApiAsUser.mockRejectedValue(
      problem(400, "/problems/validation-failed", [
        { field: "reasonCode", messages: ["reasonCode must be one of the listed values"] },
      ]),
    );

    const state = await approverAction(APP, "decline", START, form(declining));

    expect(state.message).toBe("Some values are not valid.");
    expect(state.fieldErrors).toEqual({
      reasonCode: "reasonCode must be one of the listed values",
    });
  });

  it.each(["recommend", "book", "../approve", "APPROVE", ""])(
    "refuses an act of %j from the browser without calling the API",
    async (act) => {
      await expect(approverAction(APP, act, START, form({}))).rejects.toThrow(
        PAGE,
      );

      expect(callApiAsUser).not.toHaveBeenCalled();
    },
  );

  it.each(["..", "not-an-id"])(
    "refuses an id of %j from the browser without calling the API",
    async (id) => {
      await expect(
        approverAction(id, "approve", START, form({})),
      ).rejects.toThrow("/");

      expect(callApiAsUser).not.toHaveBeenCalled();
    },
  );

  it("does not claim to know what happened when the API cannot be reached", async () => {
    callApiAsUser.mockRejectedValue(new TypeError("fetch failed"));

    await expect(
      approverAction(APP, "approve", START, form({})),
    ).rejects.toThrow(`${PAGE}?review=unreachable`);
  });
});
