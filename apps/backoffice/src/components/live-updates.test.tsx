// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SETTLE_MS } from "@/lib/live";

const ID = "a7a3e776-f516-411b-afbb-c3db348cadc2";

// The router and the address are replaced, so these tests see exactly when
// the page is asked to read its data again.
const refresh = vi.fn();
let pathname = "/bookings";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
  usePathname: () => pathname,
}));

/** A stand-in for the browser's EventSource: a test says what it carries. */
class FakeEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  static opened: FakeEventSource[] = [];
  readyState = FakeEventSource.CONNECTING;
  closed = false;
  private readonly listeners = new Map<string, (() => void)[]>();

  constructor(readonly url: string) {
    FakeEventSource.opened.push(this);
  }
  addEventListener(type: string, listener: () => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  close() {
    this.closed = true;
    this.readyState = FakeEventSource.CLOSED;
  }
  /** The stream carries an event. */
  carry(type: string) {
    if (type === "ready") this.readyState = FakeEventSource.OPEN;
    for (const listener of this.listeners.get(type) ?? []) listener();
  }
  /** The stream ended after being open: the browser will open the next. */
  endAndReconnect() {
    this.readyState = FakeEventSource.CONNECTING;
    this.carry("error");
  }
  /** The stream could not be opened at all: the browser gives up. */
  failToOpen() {
    this.readyState = FakeEventSource.CLOSED;
    this.carry("error");
  }
}

const { LiveUpdates } = await import("./live-updates");

/**
 * Spec: openspec/changes/add-live-console-updates/specs/live-updates, "The
 * console shows a change without being reloaded".
 */
const stream = () => FakeEventSource.opened.at(-1)!;
const settle = () => vi.advanceTimersByTime(SETTLE_MS);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("EventSource", FakeEventSource);
  FakeEventSource.opened = [];
  refresh.mockClear();
  pathname = "/bookings";
  document.body.innerHTML = "";
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("live updates in the console", () => {
  it("opens one stream, at the console's own address, and draws nothing", () => {
    const { container } = render(<LiveUpdates />);

    expect(FakeEventSource.opened.map((one) => one.url)).toEqual(["/live"]);
    expect(container.innerHTML).toBe("");
  });

  it("reads the page again when lending says something changed, and not before", () => {
    render(<LiveUpdates />);
    stream().carry("ready");
    settle();
    expect(refresh).not.toHaveBeenCalled();

    stream().carry("changed");
    settle();

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("asks nothing on a timer: an hour with no change reads nothing", () => {
    render(<LiveUpdates />);
    stream().carry("ready");

    vi.advanceTimersByTime(60 * 60 * 1_000);

    expect(refresh).not.toHaveBeenCalled();
    expect(FakeEventSource.opened).toHaveLength(1);
  });

  it("a burst of changes is followed by one reading", () => {
    render(<LiveUpdates />);
    stream().carry("ready");

    for (let change = 0; change < 5; change += 1) stream().carry("changed");
    settle();

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("a ping changes nothing", () => {
    render(<LiveUpdates />);
    stream().carry("ready");

    stream().carry("ping");
    settle();

    expect(refresh).not.toHaveBeenCalled();
  });

  it.each(["/applications", "/approvals", `/applications/${ID}`])(
    "reads %s again too",
    (address) => {
      pathname = address;
      render(<LiveUpdates />);
      stream().carry("ready");

      stream().carry("changed");
      settle();

      expect(refresh).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    "/applications/new",
    `/applications/${ID}/recommend`,
    `/applications/${ID}/booking/check`,
    "/simulation",
  ])("a form is not refreshed under its user: %s is left alone", (address) => {
    pathname = address;
    render(<LiveUpdates />);
    stream().carry("ready");

    stream().carry("changed");
    settle();

    expect(refresh).not.toHaveBeenCalled();
  });

  it("an application's page that shows a form being filled in is left alone, and read again once the form is gone", () => {
    pathname = `/applications/${ID}`;
    document.body.innerHTML =
      '<form><input name="amount" value="150,000" /></form>';
    render(<LiveUpdates />);
    stream().carry("ready");

    stream().carry("changed");
    settle();
    expect(refresh).not.toHaveBeenCalled();

    document.body.querySelector("form")!.remove();
    stream().carry("changed");
    settle();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("a reading put off for a form is owed: it is made when the stream next says it is there and the form is gone, once", () => {
    pathname = `/applications/${ID}`;
    document.body.innerHTML = '<form><input name="amount" /></form>';
    render(<LiveUpdates />);
    stream().carry("ready");
    stream().carry("changed");
    settle();

    // Still being filled in: still put off.
    stream().carry("ping");
    settle();
    expect(refresh).not.toHaveBeenCalled();

    document.body.querySelector("form")!.remove();
    stream().carry("ping");
    settle();
    expect(refresh).toHaveBeenCalledTimes(1);

    // Paid: the next ping owes nothing.
    stream().carry("ping");
    settle();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("nothing is owed to a page the user has since left: the next page was read when it was opened", () => {
    pathname = `/applications/${ID}`;
    document.body.innerHTML = '<form><input name="amount" /></form>';
    const { rerender } = render(<LiveUpdates />);
    stream().carry("ready");
    stream().carry("changed");
    settle();

    document.body.innerHTML = "";
    pathname = "/bookings";
    rerender(<LiveUpdates />);
    stream().carry("ping");
    settle();

    expect(refresh).not.toHaveBeenCalled();
  });

  it("goes by the page the user is on when the change arrives, not the one it started on", () => {
    const { rerender } = render(<LiveUpdates />);
    stream().carry("ready");
    pathname = "/applications/new";
    rerender(<LiveUpdates />);

    stream().carry("changed");
    settle();
    expect(refresh).not.toHaveBeenCalled();

    pathname = "/bookings";
    rerender(<LiveUpdates />);
    stream().carry("changed");
    settle();
    expect(refresh).toHaveBeenCalledTimes(1);
    // Moving between pages opened no second stream.
    expect(FakeEventSource.opened).toHaveLength(1);
  });

  it("a stream that ended is opened again by the browser, and the page is read once, in case something was missed", () => {
    render(<LiveUpdates />);
    stream().carry("ready");

    stream().endAndReconnect();
    // The browser's own reconnection: the same EventSource, ready again.
    expect(FakeEventSource.opened).toHaveLength(1);
    expect(stream().closed).toBe(false);
    stream().carry("ready");
    settle();

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("a stream that could not be opened is tried again, one at a time, waiting longer each time", () => {
    render(<LiveUpdates />);

    stream().failToOpen();
    expect(stream().closed).toBe(true);
    vi.advanceTimersByTime(999);
    expect(FakeEventSource.opened).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeEventSource.opened).toHaveLength(2);

    stream().failToOpen();
    vi.advanceTimersByTime(1_999);
    expect(FakeEventSource.opened).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(FakeEventSource.opened).toHaveLength(3);

    // Opened at last: the page is read once, and the waiting starts over.
    stream().carry("ready");
    settle();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(FakeEventSource.opened.filter((one) => !one.closed)).toHaveLength(1);
  });

  it("closes its stream and reads nothing more once it is gone", () => {
    const { unmount } = render(<LiveUpdates />);
    const opened = stream();
    opened.carry("ready");
    opened.carry("changed");

    unmount();
    vi.advanceTimersByTime(60_000);

    expect(opened.closed).toBe(true);
    expect(refresh).not.toHaveBeenCalled();
    expect(FakeEventSource.opened).toHaveLength(1);
  });
});
