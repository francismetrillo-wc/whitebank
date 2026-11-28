import { beforeEach, describe, expect, it, vi } from "vitest";
import { INITIAL_FORM_STATE } from "@/lib/application-form";
import { ApiProblem } from "@/lib/problems";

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

const {
  createDraftAction,
  runDecisionAction,
  saveDraftAction,
  submitApplicationAction,
} = await import("./actions");

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

/** An application id, as the API issues them. */
const APP = "a7a3e776-f516-411b-afbb-c3db348cadc2";

const mariaForm = () =>
  form({
    requestedAmount: "150,000",
    requestedTenorMonths: "24",
    declaredMonthlyIncome: "78,000.00",
    monthlyObligations: "12,000.00",
    consentCreditBureau: "on",
    consentDataProcessing: "on",
    consentTerms: "on",
  });
const mariaValues = {
  requestedAmountCentavos: 15_000_000,
  requestedTenorMonths: 24,
  declaredMonthlyIncomeCentavos: 7_800_000,
  monthlyObligationsCentavos: 1_200_000,
  consentCreditBureau: true,
  consentDataProcessing: true,
  consentTerms: true,
};

const outsideLimits = new ApiProblem({
  type: "/problems/outside-product-limits",
  title: "Outside the product limits",
  status: 422,
  errors: [
    {
      field: "requestedAmountCentavos",
      messages: ["The amount must be between ₱20,000.00 and ₱500,000.00."],
    },
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createDraftAction", () => {
  /** Spec: "Creating a draft in the console". */
  it("creates the draft for the chosen applicant in centavos, then opens it", async () => {
    callApiAsUser.mockResolvedValue({ id: APP });

    await expect(
      createDraftAction("maria-id", INITIAL_FORM_STATE, mariaForm()),
    ).rejects.toThrow(`/applications/${APP}?saved=1`);

    expect(callApiAsUser).toHaveBeenCalledWith("/api/applications", {
      method: "POST",
      body: { applicantId: "maria-id", productCode: "PL", ...mariaValues },
    });
  });

  it("sends an empty field as not entered, so a draft may be partial", async () => {
    callApiAsUser.mockResolvedValue({ id: "app-2" });

    await expect(
      createDraftAction("joel-id", INITIAL_FORM_STATE, form({})),
    ).rejects.toThrow("/applications/app-2?saved=1");

    expect(callApiAsUser).toHaveBeenCalledWith("/api/applications", {
      method: "POST",
      body: {
        applicantId: "joel-id",
        productCode: "PL",
        requestedAmountCentavos: null,
        requestedTenorMonths: null,
        declaredMonthlyIncomeCentavos: null,
        monthlyObligationsCentavos: null,
        consentCreditBureau: false,
        consentDataProcessing: false,
        consentTerms: false,
      },
    });
  });

  /** Spec: "An amount that is not a peso amount is caught". */
  it("catches an amount that is not a peso amount, and saves nothing", async () => {
    const typed = mariaForm();
    typed.set("requestedAmount", "150k");

    const state = await createDraftAction(
      "maria-id",
      INITIAL_FORM_STATE,
      typed,
    );

    expect(state.fieldErrors).toEqual({
      requestedAmount:
        "Enter an amount in pesos, for example 150,000 or 150,000.50.",
    });
    expect(state.values?.requestedAmount).toBe("150k");
    expect(state.attempt).toBe(1);
    expect(callApiAsUser).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  /** Spec: "An amount outside the limits is shown at the field". */
  it("shows the API's limit at the amount field, and keeps what was typed", async () => {
    callApiAsUser.mockRejectedValue(outsideLimits);
    const typed = mariaForm();
    typed.set("requestedAmount", "600,000");

    const state = await createDraftAction(
      "maria-id",
      INITIAL_FORM_STATE,
      typed,
    );

    expect(state).toEqual({
      attempt: 1,
      message: "Some values are outside what this product allows.",
      fieldErrors: {
        requestedAmount:
          "The amount must be between ₱20,000.00 and ₱500,000.00.",
      },
      values: expect.objectContaining({
        requestedAmount: "600,000",
        requestedTenorMonths: "24",
        consentTerms: true,
      }) as unknown,
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("says the service did not answer when the API cannot be reached", async () => {
    callApiAsUser.mockRejectedValue(new TypeError("fetch failed"));

    const state = await createDraftAction(
      "maria-id",
      INITIAL_FORM_STATE,
      mariaForm(),
    );

    expect(state.message).toMatch(/did not answer/);
    expect(state.values?.requestedAmount).toBe("150,000");
  });

  it("lets the redirect to sign-in through when the session has ended", async () => {
    // callApiAsUser redirects by throwing; the action must not swallow it.
    callApiAsUser.mockRejectedValue(new Redirected("/sign-in"));

    await expect(
      createDraftAction("maria-id", INITIAL_FORM_STATE, mariaForm()),
    ).rejects.toThrow("/sign-in");
  });
});

describe("saveDraftAction", () => {
  it("saves every field of the draft and returns to it", async () => {
    callApiAsUser.mockResolvedValue({ id: APP });

    await expect(
      saveDraftAction(APP, INITIAL_FORM_STATE, mariaForm()),
    ).rejects.toThrow(`/applications/${APP}?saved=1`);

    expect(callApiAsUser).toHaveBeenCalledWith(`/api/applications/${APP}`, {
      method: "PATCH",
      body: mariaValues,
    });
  });

  it("clears a field the officer emptied", async () => {
    callApiAsUser.mockResolvedValue({ id: APP });
    const typed = mariaForm();
    typed.set("requestedTenorMonths", "");
    typed.delete("consentTerms");

    await expect(
      saveDraftAction(APP, INITIAL_FORM_STATE, typed),
    ).rejects.toThrow(Redirected);

    expect(callApiAsUser).toHaveBeenCalledWith(`/api/applications/${APP}`, {
      method: "PATCH",
      body: { ...mariaValues, requestedTenorMonths: null, consentTerms: false },
    });
  });

  /** Spec: "Submitting asks for confirmation". */
  it("saves and goes to the confirmation page, without submitting, on Submit application", async () => {
    callApiAsUser.mockResolvedValue({ id: APP });
    const typed = mariaForm();
    typed.set("intent", "review");

    await expect(
      saveDraftAction(APP, INITIAL_FORM_STATE, typed),
    ).rejects.toThrow(`/applications/${APP}/submit`);

    // One call, the save. Nothing has been submitted yet.
    expect(callApiAsUser).toHaveBeenCalledTimes(1);
    expect(callApiAsUser.mock.calls[0][0]).toBe(`/api/applications/${APP}`);
  });

  it("does not go to the confirmation page when the save is refused", async () => {
    callApiAsUser.mockRejectedValue(outsideLimits);
    const typed = mariaForm();
    typed.set("intent", "review");

    const state = await saveDraftAction(APP, INITIAL_FORM_STATE, typed);

    expect(state.fieldErrors.requestedAmount).toMatch(/between/);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("says so when the application is no longer a draft", async () => {
    callApiAsUser.mockRejectedValue(
      new ApiProblem({
        type: "/problems/wrong-state",
        title: "Wrong state",
        status: 409,
      }),
    );

    const state = await saveDraftAction(APP, INITIAL_FORM_STATE, mariaForm());

    expect(state.message).toBe(
      "This application has been submitted and can no longer be changed.",
    );
    expect(state.fieldErrors).toEqual({});
  });

  it.each(["..", "../auth/me", "not-an-id"])(
    "refuses an id of %j from the browser without calling the API",
    async (id) => {
      const state = await saveDraftAction(id, INITIAL_FORM_STATE, mariaForm());

      expect(state.message).toBe("This application no longer exists.");
      expect(callApiAsUser).not.toHaveBeenCalled();
      expect(redirect).not.toHaveBeenCalled();
    },
  );
});

describe("submitApplicationAction", () => {
  it("submits the stored application and returns to it", async () => {
    callApiAsUser.mockResolvedValue({ id: APP, status: "SUBMITTED" });

    await expect(submitApplicationAction(APP)).rejects.toThrow(
      `/applications/${APP}?submitted=1`,
    );

    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/applications/${APP}/submit`,
      { method: "POST" },
    );
  });

  /** Spec: "An incomplete submission says what is missing". */
  it("says the application is incomplete and lists what is missing", async () => {
    callApiAsUser.mockRejectedValue(
      new ApiProblem({
        type: "/problems/application-incomplete",
        title: "Application incomplete",
        status: 422,
        errors: [
          {
            field: "requestedTenorMonths",
            messages: ["The tenor is required."],
          },
          {
            field: "consentDataProcessing",
            messages: ["Consent to data processing is required."],
          },
        ],
      }),
    );

    const state = await submitApplicationAction(APP);

    expect(state).toEqual({
      message:
        "The application is incomplete. Nothing was submitted. It is still a draft.",
      items: [
        "The tenor is required.",
        "Consent to data processing is required.",
      ],
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  /** Spec: "Confirming twice does not claim that nothing happened". */
  it("opens the application, with its decision, when it turns out to be submitted already", async () => {
    // A second press of the button, or a second tab: the first submission
    // went through, so saying "nothing was submitted" would be untrue. The
    // application's own page shows the decision it now has.
    callApiAsUser.mockRejectedValue(
      new ApiProblem({
        type: "/problems/wrong-state",
        title: "Wrong state",
        status: 409,
      }),
    );

    await expect(submitApplicationAction(APP)).rejects.toThrow(
      `/applications/${APP}`,
    );
    expect(redirect).toHaveBeenCalledWith(`/applications/${APP}`);
  });

  /** Spec: "A decision that did not run is shown with the way to run it". */
  it.each([500, 502, 503])(
    "shows the application as it now is when the service fails with %d part of the way",
    async (status) => {
      // Submitted and then decided: a failure here may have left it
      // submitted and not decided, or a draft. The page knows; the action
      // claims neither.
      callApiAsUser.mockRejectedValue(
        new ApiProblem({ type: "about:blank", title: "Server error", status }),
      );

      await expect(submitApplicationAction(APP)).rejects.toThrow(
        `/applications/${APP}?submit=failed`,
      );
    },
  );

  it("does not claim the draft is untouched when the refusal is about the role", async () => {
    callApiAsUser.mockRejectedValue(
      new ApiProblem({
        type: "/problems/not-permitted",
        title: "Not permitted",
        status: 403,
      }),
    );

    const state = await submitApplicationAction(APP);

    expect(state.message).toBe("Your role cannot do this.");
  });

  it("says it does not know what happened when the API cannot be reached", async () => {
    callApiAsUser.mockRejectedValue(new TypeError("fetch failed"));

    const state = await submitApplicationAction(APP);

    expect(state.message).toMatch(
      /not known whether the application was submitted/,
    );
    expect(state.message).not.toMatch(/still a draft/);
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each(["..", "not-an-id"])(
    "refuses an id of %j from the browser without calling the API",
    async (id) => {
      const state = await submitApplicationAction(id);

      expect(state.message).toBe("This application no longer exists.");
      expect(callApiAsUser).not.toHaveBeenCalled();
    },
  );

  it("lets the redirect to sign-in through when the session has ended", async () => {
    callApiAsUser.mockRejectedValue(new Redirected("/sign-in"));

    await expect(submitApplicationAction(APP)).rejects.toThrow("/sign-in");
  });
});

/** Spec: credit-decision, "Console decision view". */
describe("runDecisionAction", () => {
  /** Scenario: Running the decision again in the console. */
  it("asks the API to run the decision, then shows the application", async () => {
    callApiAsUser.mockResolvedValue({ id: APP, status: "AUTO_APPROVED" });

    await expect(runDecisionAction(APP)).rejects.toThrow(
      `/applications/${APP}`,
    );
    // The address says nothing about the run: the page shows its result.
    expect(redirect).toHaveBeenCalledWith(`/applications/${APP}`);

    expect(callApiAsUser).toHaveBeenCalledTimes(1);
    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/applications/${APP}/decision`,
      { method: "POST" },
    );
  });

  /** Scenario: A refused run is explained. */
  it("shows the application, saying the run was refused, when the API says it cannot be run", async () => {
    callApiAsUser.mockRejectedValue(
      new ApiProblem({
        type: "/problems/wrong-state",
        title: "Wrong state",
        status: 409,
      }),
    );

    await expect(runDecisionAction(APP)).rejects.toThrow(
      `/applications/${APP}?run=refused`,
    );
  });

  it("does not say the decision was run when the service fails", async () => {
    callApiAsUser.mockRejectedValue(
      new ApiProblem({
        type: "about:blank",
        title: "Server error",
        status: 500,
      }),
    );

    await expect(runDecisionAction(APP)).rejects.toThrow(
      `/applications/${APP}?run=failed`,
    );
  });

  it("says it does not know what happened when the API cannot be reached", async () => {
    callApiAsUser.mockRejectedValue(new TypeError("fetch failed"));

    await expect(runDecisionAction(APP)).rejects.toThrow(
      `/applications/${APP}?run=unreachable`,
    );
  });

  it.each([
    [404, "/problems/not-found"],
    [403, "/problems/not-permitted"],
  ])(
    "leaves a %d to the application's own page, with no claim about a run",
    async (status, type) => {
      callApiAsUser.mockRejectedValue(
        new ApiProblem({ type, title: "Refused", status }),
      );

      await expect(runDecisionAction(APP)).rejects.toThrow(
        `/applications/${APP}`,
      );
      expect(redirect).toHaveBeenCalledWith(`/applications/${APP}`);
    },
  );

  it.each(["..", "../auth/me", "not-an-id"])(
    "refuses an id of %j from the browser without calling the API",
    async (id) => {
      await expect(runDecisionAction(id)).rejects.toThrow("/applications");

      expect(redirect).toHaveBeenCalledWith("/applications");
      expect(callApiAsUser).not.toHaveBeenCalled();
    },
  );

  it("lets the redirect to sign-in through when the session has ended", async () => {
    callApiAsUser.mockRejectedValue(new Redirected("/sign-in"));

    await expect(runDecisionAction(APP)).rejects.toThrow("/sign-in");
    expect(redirect).not.toHaveBeenCalled();
  });
});
