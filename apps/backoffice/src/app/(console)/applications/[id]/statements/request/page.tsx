import Link from "next/link";
import { redirect } from "next/navigation";
import { Fact } from "@/components/applicant-card";
import { ConsolePage } from "@/components/console-page";
import { PendingButton } from "@/components/pending-button";
import { PageNotice } from "@/components/role-notice";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { moneyOrDash, tenorOrDash } from "@/lib/applications";
import { scoreText } from "@/lib/decisions";
import { getApplication, loadForPage } from "@/lib/lending";
import { requestStatementsAction } from "../../../statement-actions";

/**
 * The confirmation of a request for bank statements (edition 2.0). Opening
 * this page does nothing. It names the applicant, says what asking will
 * do, and has the one button that does it.
 */
async function RequestStatementsPage({
  params,
}: PageProps<"/applications/[id]/statements/request">) {
  const { id } = await params;
  const loaded = await loadForPage(() => getApplication(id));
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="this application" />;
  }

  const application = loaded.data;
  const applicationPath = `/applications/${application.id}`;
  // The API says whether this user may ask now. If not (another role, a
  // status it cannot be asked in, a request already made, or edition 1.0,
  // where an application carries none of this), there is nothing to
  // confirm, and the application's page shows how things stand.
  if (!application.statementActions?.canRequest) {
    redirect(applicationPath);
  }

  return (
    <main className="flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Request bank statements for {application.reference}?
        </h1>
        <p
          data-testid="act-consequence"
          className="text-sm text-muted-foreground"
        >
          {application.applicant.fullName} will be asked, in the WhiteBank app
          (simulated), for the last three months of bank statements. The
          application waits for them and nothing can be recommended until they
          arrive. When they do, the customer profile service&apos;s analysis is
          recorded and the application returns to you. Statements can be asked
          for once on an application.
        </p>
      </header>

      <Card data-testid="act-summary">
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
              label="Declared monthly income"
              value={moneyOrDash(application.declaredMonthlyIncomeCentavos)}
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

      <form
        action={requestStatementsAction.bind(null, application.id)}
        data-testid="statement-request-form"
        className="flex flex-wrap gap-3"
      >
        <PendingButton pendingLabel="Asking…">
          Confirm and request statements
        </PendingButton>
        <Button asChild variant="outline">
          <Link href={applicationPath}>Back to the application</Link>
        </Button>
      </form>
    </main>
  );
}

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page(
  props: PageProps<"/applications/[id]/statements/request">,
) {
  return (
    <ConsolePage>
      <RequestStatementsPage {...props} />
    </ConsolePage>
  );
}
