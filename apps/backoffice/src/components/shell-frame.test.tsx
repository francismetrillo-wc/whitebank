// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const address = { pathname: "/bookings", search: "" };
vi.mock("next/navigation", () => ({
  usePathname: () => address.pathname,
  useSearchParams: () => new URLSearchParams(address.search),
}));

const { ShellFrame } = await import("./shell-frame");

/**
 * Spec: openspec/specs/console-look, "On a phone the navigation opens from
 * a button". Whether the sidebar is on the screen at a given width is the
 * stylesheet's doing and is tested in a browser; here, what the button and
 * a followed link do to the frame's state.
 */
const frame = () =>
  render(
    <ShellFrame
      sidebar={
        <>
          <a href="/simulation" onClick={(event) => event.preventDefault()}>
            Simulation
          </a>
          <p>Not a link</p>
        </>
      }
      crumbs={<nav aria-label="Breadcrumb">Bookings</nav>}
      right={<button type="button">Sign out</button>}
    >
      <p>The page</p>
    </ShellFrame>,
  );
const isOpen = (container: HTMLElement) =>
  (container.firstElementChild as HTMLElement).getAttribute("data-open");
const menu = () => screen.getByRole("button", { name: /navigation$/ });

beforeEach(() => {
  address.pathname = "/bookings";
  address.search = "";
});
afterEach(cleanup);

describe("ShellFrame", () => {
  it("starts with the sidebar closed, and says so to a screen reader", () => {
    const { container } = frame();

    expect(isOpen(container)).toBe("false");
    expect(menu().getAttribute("aria-label")).toBe("Open navigation");
    expect(menu().getAttribute("aria-expanded")).toBe("false");
    expect(menu().getAttribute("aria-controls")).toBe("console-sidebar");
    expect(container.querySelector("aside")?.id).toBe("console-sidebar");
  });

  it("opens the sidebar from the button, and closes it from the same button", () => {
    const { container } = frame();

    fireEvent.click(menu());
    expect(isOpen(container)).toBe("true");
    expect(menu().getAttribute("aria-label")).toBe("Close navigation");
    expect(menu().getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(menu());
    expect(isOpen(container)).toBe("false");
  });

  it("closes the sidebar when a link in it is followed", () => {
    const { container } = frame();
    fireEvent.click(menu());

    fireEvent.click(screen.getByRole("link", { name: "Simulation" }));

    expect(isOpen(container)).toBe("false");
  });

  it("leaves the sidebar open when something in it that is not a link is pressed", () => {
    const { container } = frame();
    fireEvent.click(menu());

    fireEvent.click(screen.getByText("Not a link"));

    expect(isOpen(container)).toBe("true");
  });

  it("closes the sidebar when the page behind it is pressed", () => {
    const { container } = frame();
    fireEvent.click(menu());

    fireEvent.click(container.querySelector(".wb-scrim") as HTMLElement);

    expect(isOpen(container)).toBe("false");
    expect(container.querySelector(".wb-scrim")).toBeNull();
  });

  it("closes the sidebar on Escape, and gives the button back the focus", () => {
    const { container } = frame();
    fireEvent.click(menu());
    screen.getByRole("link", { name: "Simulation" }).focus();

    fireEvent.keyDown(screen.getByRole("link", { name: "Simulation" }), {
      key: "Escape",
    });

    expect(isOpen(container)).toBe("false");
    expect(document.activeElement).toBe(menu());
  });

  it("does nothing on Escape when the sidebar is closed", () => {
    const { container } = frame();
    screen.getByRole("button", { name: "Sign out" }).focus();

    fireEvent.keyDown(container.firstElementChild as HTMLElement, {
      key: "Escape",
    });

    expect(isOpen(container)).toBe("false");
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Sign out" }),
    );
  });

  it("closes the sidebar when the address changes for any other reason", () => {
    const { container, rerender } = frame();
    fireEvent.click(menu());
    expect(isOpen(container)).toBe("true");

    address.search = "view=signing";
    rerender(
      <ShellFrame sidebar={null} crumbs={null} right={null}>
        <p>The page</p>
      </ShellFrame>,
    );

    expect(isOpen(container)).toBe("false");
  });

  it("carries the look, and keeps the top bar as the page's header", () => {
    const { container } = frame();

    expect(
      (container.firstElementChild as HTMLElement).getAttribute("data-look"),
    ).toBe("prototype");
    const header = container.querySelector("header") as HTMLElement;
    expect(
      header.contains(screen.getByRole("button", { name: "Sign out" })),
    ).toBe(true);
    expect(header.contains(screen.getByText("The page"))).toBe(false);
  });
});
