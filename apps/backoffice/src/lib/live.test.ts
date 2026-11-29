// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRefresher,
  hasFormBeingFilled,
  LIVE_PATH,
  refreshesOn,
  retryDelayMs,
  SETTLE_MS,
} from "./live";

/**
 * Spec: openspec/changes/add-live-console-updates/specs/live-updates, "The
 * console shows a change without being reloaded".
 */
const ID = "a7a3e776-f516-411b-afbb-c3db348cadc2";

describe("which pages read their data again when lending changes", () => {
  it.each(["/applications", "/approvals", "/bookings", `/applications/${ID}`])(
    "%s does: a list, or an application's own page",
    (pathname) => {
      expect(refreshesOn(pathname)).toBe(true);
    },
  );

  it.each([
    "/applications/new",
    `/applications/${ID}/submit`,
    `/applications/${ID}/recommend`,
    `/applications/${ID}/review/approve`,
    `/applications/${ID}/review/decline`,
    `/applications/${ID}/booking/submit`,
    `/applications/${ID}/booking/check`,
    `/applications/${ID}/booking/retry`,
    "/simulation",
    "/sign-in",
    "/",
    // Not an application's id, so not an application's page.
    "/applications/not-an-id",
    `/applications/${ID}/`,
    `/bookings/${ID}`,
  ])(
    "%s does not: somebody's work in progress, or nothing to follow",
    (pathname) => {
      expect(refreshesOn(pathname)).toBe(false);
    },
  );

  it("the stream is asked for at the console's own address", () => {
    expect(LIVE_PATH).toBe("/live");
  });
});

describe("a form somebody may be filling in", () => {
  const page = (html: string) => {
    document.body.innerHTML = html;
    return document;
  };

  it.each([
    ["a text field", '<form><input name="amount" /></form>'],
    ["a number field", '<form><input type="number" name="tenor" /></form>'],
    ["a tick box", '<form><input type="checkbox" name="consent" /></form>'],
    ["a text area", '<form><textarea name="rationale"></textarea></form>'],
    ["a list to pick from", '<form><select name="reason"></select></form>'],
  ])("%s in a form counts", (_what, html) => {
    expect(hasFormBeingFilled(page(html))).toBe(true);
  });

  it.each([
    ["no form at all", "<main><p>Bookings</p></main>"],
    [
      "a form that is only a button",
      "<form><button>Prepare the offer</button></form>",
    ],
    [
      "a form with nothing but what the page itself filled in",
      '<form><input type="hidden" name="id" value="1" /><input type="submit" value="Run" /></form>',
    ],
    ["a field outside any form", '<input name="search" />'],
  ])("%s does not", (_what, html) => {
    expect(hasFormBeingFilled(page(html))).toBe(false);
  });

  it("a form in a part of the document that is not shown does not count", () => {
    const shown = page('<form><input name="amount" /></form>');
    const field = shown.querySelector("input")!;
    // The browser's own answer to "is this shown"; jsdom has none.
    field.checkVisibility = () => false;

    expect(hasFormBeingFilled(shown)).toBe(false);
  });
});

describe("one reading for a burst of changes", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("a change is followed by one reading, a quarter of a second later", () => {
    const refresh = vi.fn();
    const refresher = createRefresher(refresh);

    refresher.request();
    vi.advanceTimersByTime(SETTLE_MS - 1);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(SETTLE_MS).toBe(250);
  });

  it("five changes a moment apart are followed by one reading, after the last", () => {
    const refresh = vi.fn();
    const refresher = createRefresher(refresh);

    for (let change = 0; change < 5; change += 1) {
      refresher.request();
      vi.advanceTimersByTime(100);
    }
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(SETTLE_MS);

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("two changes far apart are each followed by a reading", () => {
    const refresh = vi.fn();
    const refresher = createRefresher(refresh);

    refresher.request();
    vi.advanceTimersByTime(1_000);
    refresher.request();
    vi.advanceTimersByTime(1_000);

    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("nothing is read once it is cancelled", () => {
    const refresh = vi.fn();
    const refresher = createRefresher(refresh);

    refresher.request();
    refresher.cancel();
    vi.advanceTimersByTime(10_000);

    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("trying again when the stream cannot be opened", () => {
  it("waits a second, then longer, and never more than thirty", () => {
    expect([0, 1, 2, 3, 4, 5, 50].map(retryDelayMs)).toEqual([
      1_000, 2_000, 5_000, 10_000, 30_000, 30_000, 30_000,
    ]);
    expect(retryDelayMs(-1)).toBe(1_000);
  });
});
