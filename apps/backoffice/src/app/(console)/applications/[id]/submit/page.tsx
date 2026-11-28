import { ConsolePage } from "@/components/console-page";
import { redirect } from "next/navigation";
import { Fact } from "@/components/applicant-card";
import { PageNotice } from "@/components/role-notice";
import { SubmitConfirmation } from "@/components/submit-confirmation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  applicationActions,
  moneyOrDash,
  tenorOrDash,
} from "@/lib/applications";
import { getApplication, loadForPage } from "@/lib/lending";
import { submitApplicationAction } from "../../actions";

/**
 * The confirmation before an application is submitted. Submitting cannot be
 * undone, so the officer sees what is about to be submitted and confirms it
 * here, or goes back. Opening this page submits nothing: only the button
 * does.
 */
async function ConfirmSubmissionPage({
  params,
}: PageProps<"/applications/[id]/submit">) {
  const { id } = await params;
  const loaded = await loadForPage(() => getApplication(id));
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="this application" />;
  }

  const application = loaded.data;
  const applicationPath = `/applications/${application.id}`;
  // Nothing to confirm for an application that is no longer a draft.
  if (!applicationActions(application.status).canSubmit) {
    redirect(applicationPath);
  }

  return (
    <main className="flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Submit {application.reference}?
        </h1>
        <p className="text-sm text-muted-foreground">
          Check what is about to be submitted. Once submitted, the application
          can no longer be changed.
        </p>
      </header>

      <Card data-testid="submission-summary">
        <CardHeader>
          <CardTitle>{application.applicant.fullName}</CardTitle>
          <CardDescription>{application.product.name}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Fact
              label="Amount"
              value={moneyOrDash(application.requestedAmountCentavos)}
            />
            <Fact
              label="Tenor"
              value={tenorOrDash(application.requestedTenorMonths)}
            />
            <Fact
              label="Declared monthly income"
              value={moneyOrDash(application.declaredMonthlyIncomeCentavos)}
            />
            <Fact
              label="Monthly obligations"
              value={moneyOrDash(application.monthlyObligationsCentavos)}
            />
          </dl>
        </CardContent>
      </Card>

      <SubmitConfirmation
        action={submitApplicationAction.bind(null, application.id)}
        backHref={applicationPath}
      />
    </main>
  );
}

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page(props: PageProps<"/applications/[id]/submit">) {
  return (
    <ConsolePage>
      <ConfirmSubmissionPage {...props} />
    </ConsolePage>
  );
}
