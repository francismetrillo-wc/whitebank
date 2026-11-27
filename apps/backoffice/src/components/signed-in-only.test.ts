import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
vi.mock("@/lib/session", () => ({ getCurrentUser }));

const { SignedInOnly } = await import("./signed-in-only");

beforeEach(() => {
  vi.clearAllMocks();
});

/** Spec: "No console page renders without an accepted session". */
describe("SignedInOnly", () => {
  const page = "the page";

  it("hands the page back once the API has accepted the session", async () => {
    getCurrentUser.mockResolvedValue({ fullName: "Paolo Tan" });

    expect(await SignedInOnly({ children: page })).toBe(page);
    expect(getCurrentUser).toHaveBeenCalledTimes(1);
  });

  it("hands nothing back when the session is not accepted", async () => {
    // getCurrentUser sends the visitor to sign-in by throwing a redirect.
    getCurrentUser.mockRejectedValue(new Error("redirect to /sign-in"));

    await expect(SignedInOnly({ children: page })).rejects.toThrow(
      "redirect to /sign-in",
    );
  });

  it("does not hand the page back before the API has answered", async () => {
    let accept: (user: unknown) => void = () => {};
    getCurrentUser.mockReturnValue(
      new Promise((resolve) => {
        accept = resolve;
      }),
    );

    let rendered: unknown = "nothing yet";
    const rendering = SignedInOnly({ children: page }).then((result) => {
      rendered = result;
    });
    await Promise.resolve();
    expect(rendered).toBe("nothing yet");

    accept({ fullName: "Paolo Tan" });
    await rendering;
    expect(rendered).toBe(page);
  });
});
