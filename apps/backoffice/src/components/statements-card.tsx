import Link from "next/link";
import { Fact } from "@/components/applicant-card";
import { PendingButton } from "@/components/pending-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Application } from "@/lib/applications";
import {
  describeStatements,
  type StatementRequest,
  statementRequestHref,
} from "@/lib/statements";

/**
 * The analysis of a borrower's bank statements, as the API returned it:
 * the result in words, what it rests on, and that it is simulated. Shown
 * on the application's page and where a recommendation is made, so that
 * the officer sees it where it is used.
 *
 * That an analysis which is not available can be run again is said only
 * when the API says this user may: once the application has left review
 * it may not be, and the sentence would promise an act nobody has.
 */
export function StatementAnalysis({
  statements,
  mayRunAgain = false,
}: {
  statements: StatementRequest;
  /** The API's `statementActions.canRunAnalysis` for the signed-in user. */
  mayRunAgain?: boolean;
}) {
  const described = describeStatements(statements);
  if (!described.analysis) return null;
  const { analysis } = described;

  return (
    <section data-testid="statement-analysis" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-medium">Statement analysis</h3>
        <Badge
          data-testid="analysis-result"
          data-tone={analysis.tone}
          variant={
            analysis.tone === "good"
              ? "default"
              : analysis.tone === "bad"
                ? "destructive"
                : "secondary"
          }
        >
          {analysis.result}
        </Badge>
        {analysis.simulated && (
          <Badge
            variant="outline"
            data-testid="analysis-simulated"
            title="No real provider was asked"
          >
            Simulated
          </Badge>
        )}
      </div>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {analysis.facts.map((fact) => (
          <div key={fact.testId} data-testid={fact.testId}>
            <Fact label={fact.label} value={fact.value} />
          </div>
        ))}
      </dl>
      <p
        data-testid="analysis-explanation"
        className="text-xs text-muted-foreground"
      >
        {analysis.explanation}
        {mayRunAgain ? " The analysis can be run again." : ""} The comparison is
        the lending system&apos;s; the figures are the service&apos;s.
      </p>
    </section>
  );
}

/**
 * Edition 2.0, on the application page: the bank statements a loan officer
 * asked the borrower for, when they were received, their analysis, and the
 * acts the API allows the signed-in user. In edition 1.0 an application
 * carries none of this and nothing is drawn.
 *
 * Nothing here decides who may do what: "Request bank statements" and
 * "Run the analysis again" are offered only when the API says this user
 * may, and asking leads to a page where it is confirmed (ADR-002 R4).
 */
export function StatementsCard({
  application,
  runAnalysisAction,
}: {
  application: Pick<Application, "id" | "statements" | "statementActions">;
  /** Asks the API to run the analysis again. Bound to the application by the page. */
  runAnalysisAction: () => Promise<void>;
}) {
  const { statements, statementActions } = application;
  // Edition 1.0, or an application nobody asked for statements on and
  // nobody may.
  if (statements === undefined || !statementActions) return null;
  if (statements === null && !statementActions.canRequest) return null;

  const described = statements ? describeStatements(statements) : null;

  return (
    <Card data-testid="statements-card">
      <CardHeader>
        <CardTitle>Bank statements</CardTitle>
        <CardDescription>
          A loan officer may ask a referred applicant for the last three months
          of bank statements. The borrower gives them in the app, and the
          customer profile service&apos;s analysis of them is shown here.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {described && statements ? (
          <>
            <section className="flex flex-col gap-1 text-sm">
              <p data-testid="statements-asked">{described.asked}</p>
              <p data-testid="statements-state">{described.state}</p>
            </section>
            <StatementAnalysis
              statements={statements}
              mayRunAgain={statementActions.canRunAnalysis}
            />
          </>
        ) : (
          <p data-testid="no-statements" className="text-sm">
            No bank statements have been asked for.
          </p>
        )}

        {(statementActions.canRequest || statementActions.canRunAnalysis) && (
          <section
            data-testid="statement-actions"
            className="flex flex-col gap-3 rounded-md border p-4"
          >
            {statementActions.canRequest && (
              <>
                <div>
                  <Button asChild variant="outline">
                    <Link href={statementRequestHref(application.id)}>
                      Request bank statements
                    </Link>
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  This opens a page where you confirm it. Nothing happens before
                  that.
                </p>
              </>
            )}
            {statementActions.canRunAnalysis && (
              <form action={runAnalysisAction} data-testid="run-analysis">
                <PendingButton pendingLabel="Running the analysis…">
                  Run the analysis again
                </PendingButton>
              </form>
            )}
          </section>
        )}
      </CardContent>
    </Card>
  );
}
