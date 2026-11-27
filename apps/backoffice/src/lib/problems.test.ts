import { describe, expect, it } from "vitest";
import { signInMessage, toProblem } from "./problems";

describe("toProblem", () => {
  it("keeps a problem document as the API sent it", () => {
    const sent = {
      type: "/problems/not-permitted",
      title: "Not permitted",
      status: 403,
      detail: "Your role cannot do this.",
    };

    expect(toProblem(sent, 403)).toEqual(sent);
  });

  it("describes a response that is not a problem document by its status", () => {
    expect(toProblem("Bad Gateway", 502)).toEqual({
      type: "about:blank",
      title: "Unexpected response",
      status: 502,
      detail: "The API answered 502.",
    });
    expect(toProblem(null, 500).status).toBe(500);
  });
});

describe("signInMessage", () => {
  const problem = (type: string) => ({ type, title: "x", status: 400 });

  it("says the same thing for a wrong password and an unknown username", () => {
    expect(signInMessage(problem("/problems/invalid-credentials"))).toBe(
      "The username or password is not correct.",
    );
  });

  it("explains a rate limit and an incomplete form", () => {
    expect(signInMessage(problem("/problems/rate-limited"))).toMatch(/Wait/);
    expect(signInMessage(problem("/problems/validation-failed"))).toMatch(
      /username and password/,
    );
  });

  it("never shows an unexpected problem's own text to the user", () => {
    const message = signInMessage({
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
      detail: "relation users does not exist",
    });

    expect(message).not.toContain("relation");
  });
});
