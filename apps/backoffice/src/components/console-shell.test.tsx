// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiHealth, SystemStatus } from "@/lib/api";

const getSystemStatus = vi.fn<() => Promise<SystemStatus>>();
const getCurrentUser = vi.fn();
const listBookingsOnce = vi.fn();
const listApplicationsOnce = vi.fn();
const address = { pathname: "/bookings", search: "" };

vi.mock("@/lib/system-status", () => ({ systemStatusOnce: getSystemStatus }));
vi.mock("@/lib/session", () => ({ getCurrentUser }));
vi.mock("@/lib/lending", () => ({ listBookingsOnce, listApplicationsOnce }));
vi.mock("@/app/sign-in/actions", () => ({ signOutAction: async () => {} }));
vi.mock("next/navigation", () => ({
  usePathname: () => address.pathname,
  useSearchParams: () => new URLSearchParams(address.search),
}));
// The parts that read the API themselves, each replaced by a mark.
vi.mock("@/components/edition-mark", () => ({
  EditionMark: () => <span data-testid="edition-mark">Edition 2.0</span>,
}));
vi.mock("@/components/console-nav", () => ({
  ConsoleNav: () => <nav aria-label="Main" data-testid="classic-nav" />,
}));
vi.mock("@/components/signed-in-user", () => ({
  SignedInUser: () => <div data-testid="classic-user" />,
  SignedInUserPlaceholder: () => null,
}));
vi.mock("@/components/live-updates-for-staff", () => ({
  LiveUpdatesForStaff: () => <span data-testid="live-updates" />,
}));

const { ClassicShell, ConsoleShell, PrototypeShell } =
  await import("./console-shell");
const { ApiProblem } = await import("@/lib/problems");

/**
 * Spec: openspec/specs/console-look, "The console of edition 2.0 has the
 * prototype's frame".
 */
const health = (edition?: string): ApiHealth => ({
  status: "ok",
  environment: "local",
  edition,
  database: "up",
  externalServices: "simulated",
  checkedAt: "2026-12-01T02:00:00.000Z",
});
const answers = (edition?: string): SystemStatus => ({
  reachable: true,
  health: health(edition),
});
const marco = {
  id: "marco-id",
  username: "marco.bautista",
  fullName: "Marco Bautista",
  role: "LOAN_OPS",
  authorityLimitCentavos: null,
};
const row = (id: string, status: string) => ({ id, status });
const frameOf = async () =>
  (await ConsoleShell({ children: <p data-testid="page">The page</p> })).type;

beforeEach(() => {
  vi.clearAllMocks();
  address.pathname = "/bookings";
  address.search = "";
  getCurrentUser.mockResolvedValue(marco);
  listBookingsOnce.mockResolvedValue([
    row("1", "READY_FOR_BOOKING"),
    row("2", "BOOKING_PENDING_CHECK"),
    row("3", "AUTO_APPROVED"),
    row("4", "BOOKED"),
  ]);
  listApplicationsOnce.mockResolvedValue([row("5", "REFERRED")]);
});
afterEach(cleanup);

describe("ConsoleShell", () => {
  it("draws the prototype's frame when the API states edition 2.0", async () => {
    getSystemStatus.mockResolvedValue(answers("2.0"));

    expect(await frameOf()).toBe(PrototypeShell);
  });

  /** Scenario: The frame of edition 1.0 is the header it had. */
  it("draws the frame of edition 1.0 when the API states edition 1.0", async () => {
    getSystemStatus.mockResolvedValue(answers("1.0"));

    expect(await frameOf()).toBe(ClassicShell);
  });

  /** Scenario: The API does not say which edition it is. */
  it("draws the frame of edition 1.0 when the API's answer states no edition", async () => {
    getSystemStatus.mockResolvedValue(answers(undefined));

    expect(await frameOf()).toBe(ClassicShell);
  });

  it("draws the frame of edition 1.0 when the API does not answer", async () => {
    getSystemStatus.mockResolvedValue({ reachable: false } as SystemStatus);

    expect(await frameOf()).toBe(ClassicShell);
  });

  it("draws the frame of edition 1.0 for an edition it does not know", async () => {
    getSystemStatus.mockResolvedValue(answers("3.0"));

    expect(await frameOf()).toBe(ClassicShell);
  });
});

describe("ClassicShell", () => {
  /** Scenario: The frame of edition 1.0 is the header it had. */
  it("is the header with the name, the simulated mark, the links and the user, and nothing of the look", () => {
    const { container } = render(
      <ClassicShell>
        <p data-testid="page">The page</p>
      </ClassicShell>,
    );

    const header = container.querySelector("header");
    expect(header).not.toBeNull();
    const inHeader = within(header as HTMLElement);
    expect(
      inHeader
        .getByRole("link", { name: "WhiteBank Lending" })
        .getAttribute("href"),
    ).toBe("/");
    expect(inHeader.getByText("Simulated services")).toBeTruthy();
    expect(inHeader.getByTestId("classic-nav")).toBeTruthy();
    expect(inHeader.getByTestId("classic-user")).toBeTruthy();
    expect(screen.getByTestId("page")).toBeTruthy();

    expect(container.querySelector("[data-look]")).toBeNull();
    expect(container.querySelector("aside")).toBeNull();
    expect(container.querySelector('[class*="wb-"]')).toBeNull();
    // The frame's own elements, as they were before edition 2.0 had one.
    expect((container.firstElementChild as HTMLElement).className).toBe(
      "flex min-h-full flex-1 flex-col",
    );
    expect(header?.className).toBe("border-b");
    expect(screen.getByTestId("page").parentElement?.className).toBe(
      "mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-6",
    );
  });
});

describe("PrototypeShell", () => {
  const drawn = async () =>
    render(
      await PrototypeShell({ children: <p data-testid="page">The page</p> }),
    );

  it("carries the look, and has the navigation in a sidebar and the page beside it", async () => {
    const { container } = await drawn();

    const frame = container.firstElementChild as HTMLElement;
    expect(frame.getAttribute("data-look")).toBe("prototype");
    const sidebar = container.querySelector("aside") as HTMLElement;
    expect(
      within(sidebar).getByRole("navigation", { name: "Main" }),
    ).toBeTruthy();
    expect(sidebar.contains(screen.getByTestId("page"))).toBe(false);
    expect(screen.getByTestId("page")).toBeTruthy();
    expect(screen.getByTestId("live-updates")).toBeTruthy();
  });

  it("has the marks, the user's name and role, and one way out, in the page's header", async () => {
    const { container } = await drawn();

    const header = within(container.querySelector("header") as HTMLElement);
    expect(header.getByText("Simulated services")).toBeTruthy();
    expect(header.getByTestId("edition-mark").textContent).toBe("Edition 2.0");
    expect(header.getByTestId("current-user-name").textContent).toBe(
      "Marco Bautista",
    );
    expect(header.getByTestId("current-user-role").textContent).toBe(
      "Loan operations",
    );
    expect(screen.getAllByRole("button", { name: "Sign out" })).toHaveLength(1);
    expect(screen.getAllByTestId("current-user-name")).toHaveLength(1);
  });

  it("repeats the user's name in the sidebar for the eye only", async () => {
    const { container } = await drawn();

    const repeated = container.querySelector(".wb-sideuser") as HTMLElement;
    expect(repeated.textContent).toContain("Marco Bautista");
    expect(repeated.getAttribute("aria-hidden")).toBe("true");
  });

  it("offers the role's links in groups, and marks the page being shown", async () => {
    await drawn();

    const nav = within(screen.getByRole("navigation", { name: "Main" }));
    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Work queue2",
      "Documents and signing1",
      "Bookings",
      "Disbursements",
      "Booking exceptions",
      "Simulation",
    ]);
    const current = nav
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.map((link) => link.getAttribute("href"))).toEqual([
      "/bookings",
    ]);
  });

  it("marks a view as the page being shown when the address names it", async () => {
    address.search = "view=signing";
    await drawn();

    const current = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.map((link) => link.getAttribute("href"))).toEqual([
      "/bookings?view=signing",
    ]);
    expect(screen.getByTestId("crumbs").textContent).toBe(
      "Closing and booking/Documents and signing",
    );
  });

  it("counts the rows of a view beside its link, without making the count part of the link's name", async () => {
    await drawn();

    // Found by the words on it, whatever the count.
    const queue = screen.getByRole("link", { name: "Work queue" });
    expect(within(queue).getByTestId("nav-count").textContent).toBe("2");
    expect(
      within(
        screen.getByRole("link", { name: "Booking exceptions" }),
      ).queryByTestId("nav-count"),
    ).toBeNull();
    // One call for the list, however many links count it.
    expect(listBookingsOnce.mock.calls.length).toBeGreaterThan(0);
    expect(listApplicationsOnce).not.toHaveBeenCalled();
  });

  it("asks only for the list of the signed-in role", async () => {
    getCurrentUser.mockResolvedValue({
      ...marco,
      fullName: "Paolo Tan",
      role: "LOAN_OFFICER",
    });
    address.pathname = "/applications";
    await drawn();

    expect(listBookingsOnce).not.toHaveBeenCalled();
    expect(
      within(screen.getByRole("link", { name: "Work queue" })).getByTestId(
        "nav-count",
      ).textContent,
    ).toBe("1");
    expect(screen.getByTestId("crumbs").textContent).toBe("Applications");
  });

  it("asks for no list for an approver, whose sidebar counts nothing", async () => {
    getCurrentUser.mockResolvedValue({
      ...marco,
      fullName: "Rina Aquino",
      role: "APPROVER",
    });
    address.pathname = "/approvals";
    await drawn();

    expect(listBookingsOnce).not.toHaveBeenCalled();
    expect(listApplicationsOnce).not.toHaveBeenCalled();
    expect(screen.queryAllByTestId("nav-count")).toHaveLength(0);
  });

  it("still draws the frame, with no counts, when the API refuses the list", async () => {
    listBookingsOnce.mockRejectedValue(
      new ApiProblem({
        type: "/problems/forbidden",
        title: "Forbidden",
        status: 403,
        detail: "Not for this role.",
      }),
    );
    await drawn();

    expect(screen.queryAllByTestId("nav-count")).toHaveLength(0);
    expect(screen.getByRole("link", { name: "Bookings" })).toBeTruthy();
  });

  it("does not hide a failure that is not the API's refusal", async () => {
    listBookingsOnce.mockRejectedValue(new Error("no route to host"));

    await expect(PrototypeShell({ children: null })).rejects.toThrow(
      "no route to host",
    );
  });
});
