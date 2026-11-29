import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  answeringProviders,
  answeringProvidersText,
  type Decision,
  describeDecision,
} from "@/lib/decisions";
import { ScrollHint } from "@/components/scroll-hint";

/**
 * One decision in full, as the API recorded it: the outcome, the score and
 * what it is made of, the reasons, every rule with what it looked at, the
 * recommended terms, the policy version, and that the services are
 * simulated. Nothing here is worked out by the console.
 */
export function DecisionPanel({
  decision,
  replayHref,
}: {
  decision: Decision;
  /**
   * Where "Replay this decision" leads. Null for a role the API does not
   * let replay: the link is then not offered at all.
   */
  replayHref: string | null;
}) {
  const view = describeDecision(decision);
  const providers = answeringProviders(decision);

  return (
    <div data-testid="decision" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="decision-outcome"
            className="text-lg font-semibold tracking-tight"
          >
            {view.outcome}
          </span>
          <Badge variant="outline" data-testid="decision-policy">
            {view.policy}
          </Badge>
          {view.simulated && (
            <Badge
              variant="outline"
              data-testid="decision-simulated"
              title="No real provider was asked"
            >
              Simulated
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {view.title}, made by the system on {view.decidedAt}.
          {view.simulated &&
            providers.length > 0 &&
            ` The answers came from ${answeringProvidersText(decision)}; no real provider was asked.`}
        </p>
      </div>

      {view.missing.length > 0 && (
        <ul
          data-testid="decision-missing"
          className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm"
        >
          {view.missing.map((sentence) => (
            <li key={sentence}>{sentence}</li>
          ))}
        </ul>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Score</h3>
        <p data-testid="decision-score" className="text-sm">
          {view.score}
        </p>
        {view.scored && (
          <table
            data-testid="score-parts"
            className="w-full max-w-md text-left text-sm"
          >
            <tbody>
              {view.parts.map((part) => (
                <tr key={part.label} className="border-b last:border-b-0">
                  <th scope="row" className="py-1.5 pr-4 font-normal">
                    {part.label}
                  </th>
                  <td className="py-1.5 text-right tabular-nums">
                    {part.points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {view.reasons.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Reasons</h3>
          <ul data-testid="decision-reasons" className="flex flex-col gap-1.5">
            {view.reasons.map((reason) => (
              <li key={reason.code} className="flex flex-wrap gap-2 text-sm">
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                  {reason.code}
                </code>
                <span>{reason.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(view.recommended || view.price) && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Recommended terms</h3>
          <dl
            data-testid="decision-terms"
            className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2"
          >
            {view.recommended && (
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">
                  Amount and tenor
                </dt>
                <dd>{view.recommended}</dd>
              </div>
            )}
            {view.price && (
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Price</dt>
                <dd>{view.price}</dd>
              </div>
            )}
          </dl>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Rules</h3>
        <ScrollHint />
        <div className="overflow-x-auto">
          {/* Wide enough to be read: on a narrow screen it scrolls in its
              box, and no rule's name is squeezed into a word a line. */}
          <table
            data-testid="decision-rules"
            className="w-full min-w-[40rem] text-left text-sm"
          >
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-1.5 pr-4 font-medium">
                  Rule
                </th>
                <th scope="col" className="py-1.5 pr-4 font-medium">
                  Kind
                </th>
                <th scope="col" className="py-1.5 pr-4 font-medium">
                  What it looked at
                </th>
                <th scope="col" className="py-1.5 font-medium">
                  Result
                </th>
              </tr>
            </thead>
            <tbody>
              {view.rules.map((rule) => (
                <tr
                  key={rule.id}
                  data-testid="decision-rule"
                  className="border-b last:border-b-0"
                >
                  <th scope="row" className="py-1.5 pr-4 font-normal">
                    {rule.name}
                  </th>
                  <td className="py-1.5 pr-4 text-muted-foreground">
                    {rule.kind}
                  </td>
                  <td className="py-1.5 pr-4">{rule.value}</td>
                  <td
                    className={rule.attention ? "py-1.5 font-medium" : "py-1.5"}
                  >
                    {rule.result}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {replayHref && (
        <div>
          <Button asChild variant="outline" size="sm">
            {/* Not fetched ahead of a press: a replay is asked for, not guessed. */}
            <Link href={replayHref} prefetch={false} data-testid="replay-link">
              Replay this decision
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
