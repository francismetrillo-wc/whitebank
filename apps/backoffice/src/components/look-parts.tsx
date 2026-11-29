import type { Stage } from "@/lib/console-look";
import type { Count } from "@/lib/list-views";

/**
 * Parts only the console of edition 2.0 draws, after the project's
 * prototype. Each shows what it is handed and works nothing out.
 */

/** The figures above a list: counts of the rows the page was given. */
export function Counts({ counts }: { counts: Count[] }) {
  return (
    <ul
      data-testid="counts"
      data-count={counts.length}
      aria-label="Counts of the rows listed"
      className="wb-kpis"
    >
      {counts.map((count) => (
        <li key={count.label} data-testid="count" className="wb-kpi">
          <p>{count.label}</p>
          <b>{count.count}</b>
          {count.note && <small>{count.note}</small>}
        </li>
      ))}
    </ul>
  );
}

const STATE_WORDS: Record<Stage["state"], string> = {
  passed: "passed",
  current: "the present stage",
  stopped: "stopped here",
  ahead: "still to come",
};

/** How far an application has come. Nothing is drawn when there are no stages. */
export function Stages({ stages }: { stages: Stage[] }) {
  if (stages.length === 0) return null;
  return (
    <ol data-testid="stages" aria-label="Stages" className="wb-stages">
      {stages.map((stage) => (
        <li
          key={stage.name}
          data-testid="stage"
          data-state={stage.state}
          aria-current={stage.state === "current" ? "step" : undefined}
        >
          <span data-testid="stage-name">{stage.name}</span>
          {/* Colour is not the only sign of where it stands. */}
          <span className="wb-sr">: {STATE_WORDS[stage.state]}</span>
        </li>
      ))}
    </ol>
  );
}
