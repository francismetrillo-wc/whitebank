import { redirect } from "next/navigation";
import { Fact } from "@/components/applicant-card";
import { ConsolePage } from "@/components/console-page";
import { RecommendForm } from "@/components/review-forms";
import { StatementAnalysis } from "@/components/statements-card";
import { PageNotice } from "@/components/role-notice";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { moneyOrDash, tenorOrDash } from "@/lib/applications";
import { scoreText } from "@/lib/decisions";
import {
  getApplication,
  listReviewReasons,
  loadForPage,
} from "@/lib/lending";
import { termsText } from "@/lib/review";
import { recommendFormFor } from "@/lib/review-form";
import { recommendAction } from "../../review-actions";

/**
 * Where a loan officer recommends on a referred application. Opening this
 * page does nothing: only the button sends a recommendation, and the page
 * says first what sending one means.
 */
async function RecommendPage({
  params,
}: PageProps<"/applications/[id]/recommend">) {
  const { id } = await params;
  const loaded = await loadForPage(async () => ({
    application: await getApplication(id),
    reasons: await listReviewReasons(),
  }));
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="this application" />;
  }

  const { application, reasons } = loaded.data;
  const applicationPath = `/applications/${application.id}`;
  // The API says whether this user may recommend on it now. If not, there
  // is nothing to do here: the application's page shows how things stand.
  if (!application.review.actions.includes("RECOMMEND")) {
    redirect(applicationPath);
  }
  const system = application.decision?.recommendedTerms ?? null;

  return (
    <main className="flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Recommend on {application.reference}
        </h1>
        <p className="text-sm text-muted-foreground">
          Your recommendation goes to an approver, who approves it, declines
          it or returns it to you. Once it is sent you cannot change it
          unless it is returned.
        </p>
      </header>

      <Card data-testid="recommend-summary">
        <CardHeader>
          <CardTitle>{application.applicant.fullName}</CardTitle>
          <CardDescription>{application.product.name}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Fact
              label="Applied for"
              value={`${moneyOrDash(application.requestedAmountCentavos)} over ${tenorOrDash(application.requestedTenorMonths)}`}
            />
            <Fact
              label="The system recommends"
              value={system ? termsText(system) : "No terms"}
            />
            {application.decision && (
              <Fact
                label="Automated decision"
                value={scoreText(application.decision)}
              />
            )}
            {application.decision && (
              <Fact
                label="Why it was referred"
                value={application.decision.reasons
                  .map((reason) => reason.text)
                  .join(" ")}
              />
            )}
          </dl>
        </CardContent>
      </Card>

      {/* Edition 2.0: what the borrower's statements showed, where the
          recommendation that rests on it is made. */}
      {application.statements?.analysis && (
        <Card data-testid="recommend-statements">
          <CardHeader>
            <CardTitle>Bank statements</CardTitle>
            <CardDescription>
              Asked for by {application.statements.requestedBy.fullName} and
              given by the borrower in the app.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <StatementAnalysis
              statements={application.statements}
              mayRunAgain={application.statementActions?.canRunAnalysis}
            />
          </CardContent>
        </Card>
      )}

      <RecommendForm
        action={recommendAction.bind(null, application.id)}
        initial={recommendFormFor(application)}
        reasons={reasons}
        backHref={applicationPath}
      />
    </main>
  );
}

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page(props: PageProps<"/applications/[id]/recommend">) {
  return (
    <ConsolePage>
      <RecommendPage {...props} />
    </ConsolePage>
  );
}
