/**
 * How a change in lending reaches a page of the console without a reload,
 * in edition 2.0: the rules, kept apart from the browser so that each has
 * a test.
 *
 * The lending API announces every committed change on a stream. The stream
 * says that something changed and nothing else. A page that shows lending
 * data then reads it again, through the same authorised path it was first
 * read by, so nothing here decides what anyone may see (ADR-002 R4).
 */

/** The console's own address for the stream: its server relays the API's. */
export const LIVE_PATH = "/live";

const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** The pages that show what others change: the three lists, and one application. */
const READING_PAGES = [
  /^\/applications$/,
  /^\/approvals$/,
  /^\/bookings$/,
  new RegExp(`^/applications/${ID}$`),
];

/**
 * Whether a change elsewhere should make this page read its data again.
 * Only the lists and an application's own page: a page for a new
 * application, a recommendation or a confirmation is somebody's work in
 * progress, and is left as it is.
 */
export const refreshesOn = (pathname: string): boolean =>
  READING_PAGES.some((page) => page.test(pathname));

/** What a person types in or picks from, as opposed to a button. */
const FILLED_IN = [
  'input:not([type="hidden"]):not([type="submit"]):not([type="button"])',
  "textarea",
  "select",
].join(", ");

/**
 * Whether the page on the screen has a form somebody may be filling in. An
 * application that is still a draft is edited on its own page, so the
 * address alone does not say. A part of the document that is not shown is
 * not counted.
 */
export function hasFormBeingFilled(root: ParentNode): boolean {
  return [...root.querySelectorAll<HTMLElement>(`form :is(${FILLED_IN})`)].some(
    (control) => control.checkVisibility?.() ?? true,
  );
}

/** How long to wait for a burst of changes to end before reading again. */
export const SETTLE_MS = 250;

/**
 * One reading for a burst of changes. A decision and its offer are two
 * transactions and two announcements, a moment apart: each request puts
 * the reading off by `waitMs`, and it happens once when they stop.
 */
export function createRefresher(
  refresh: () => void,
  waitMs: number = SETTLE_MS,
): { request(): void; cancel(): void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    request() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        refresh();
      }, waitMs);
    },
    cancel() {
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}

/**
 * How long to wait before trying to open the stream again when it could
 * not be opened at all: a second, then longer, never more than thirty.
 */
export function retryDelayMs(attempt: number): number {
  const steps = [1_000, 2_000, 5_000, 10_000, 30_000];
  return steps[Math.min(Math.max(attempt, 0), steps.length - 1)];
}
