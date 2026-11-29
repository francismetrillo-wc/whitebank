// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { stagesFor } from "@/lib/console-look";
import { Counts, Stages } from "./look-parts";

afterEach(cleanup);

/** Spec: openspec/specs/console-look. */
describe("Counts", () => {
  it("shows each figure under its name, with what it is a count of", () => {
    render(
      <Counts
        counts={[
          { label: "Ready to book", count: 1 },
          { label: "Booked", count: 6, note: "of the 13 listed below" },
        ]}
      />,
    );

    const tiles = screen.getAllByTestId("count");
    expect(tiles.map((tile) => tile.textContent)).toEqual([
      "Ready to book1",
      "Booked6of the 13 listed below",
    ]);
    expect(screen.getByRole("list").getAttribute("aria-label")).toBe(
      "Counts of the rows listed",
    );
  });
});

describe("Stages", () => {
  it("draws the seven stages, the present one marked as the current step", () => {
    render(
      <Stages
        stages={stagesFor({ status: "READY_FOR_BOOKING", decision: null })}
      />,
    );

    const stages = screen.getAllByTestId("stage");
    expect(
      screen.getAllByTestId("stage-name").map((name) => name.textContent),
    ).toEqual([
      "Application",
      "Decision",
      "Review",
      "Approval",
      "Offer",
      "Booking",
      "Released",
    ]);
    expect(stages.map((stage) => stage.getAttribute("data-state"))).toEqual([
      "passed",
      "passed",
      "passed",
      "passed",
      "passed",
      "current",
      "ahead",
    ]);
    const current = stages.filter(
      (stage) => stage.getAttribute("aria-current") === "step",
    );
    expect(current.map((stage) => stage.textContent)).toEqual([
      "Booking: the present stage",
    ]);
  });

  it("says in words where a declined application stopped: colour is not the only sign", () => {
    render(
      <Stages
        stages={stagesFor({
          status: "DECLINED",
          decision: { outcome: "DECLINE" },
        })}
      />,
    );

    // In the page's text, for a screen reader and for whoever sees no colour.
    expect(
      screen.getAllByTestId("stage").map((stage) => stage.textContent),
    ).toEqual([
      "Application: passed",
      "Decision: stopped here",
      "Review: still to come",
      "Approval: still to come",
      "Offer: still to come",
      "Booking: still to come",
      "Released: still to come",
    ]);
  });

  it("draws nothing when there are no stages", () => {
    const { container } = render(
      <Stages stages={stagesFor({ status: "ON_HOLD", decision: null })} />,
    );

    expect(container.innerHTML).toBe("");
  });
});
