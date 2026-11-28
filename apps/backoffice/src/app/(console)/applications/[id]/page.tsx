import Link from "next/link";
import { ApplicantCard, Fact } from "@/components/applicant-card";
import { ApplicationForm } from "@/components/application-form";
import { CaseHistory } from "@/components/case-history";
import { PageNotice } from "@/components/role-notice";
import { StatusBadge } from "@/components/status-badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formForApplication } from "@/lib/application-form";
import {
  type Application,
  applicationActions,
  moneyOrDash,
  tenorOrDash,
} from "@/lib/applications";
import { formatDateTime } from "@/lib/format";
import { getApplication, loadForPage } from "@/lib/lending";
import { saveDraftAction } from "../actions";

/**
 * One application: who it is for, what is asked, its status and its
 * history. A draft is shown as a form. Anything past a draft is shown
 * read-only, with nothing to edit and no submit button.
 */
export default async function ApplicationPage({
  params,
  searchParams,
}: PageProps<"/applications/[id]">) {
  const { id } = await params;
  const { saved, submitted } = await searchParams;
  const loaded = await loadForPage(() => getApplication(id));
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="this application" />;
  }

  const application = loaded.data;
  const { canEdit } = applicationActions(application.status);

  return (
    <main className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Link
          href="/applications"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          ← Applications
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1
            data-testid="application-reference"
            className="text-2xl font-semibold tracking-tight"
          >
            {application.reference}
          </h1>
          <StatusBadge status={application.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          {application.product.name} for {application.applicant.fullName}.
          Created by {application.createdBy.fullName} on{" "}
          {formatDateTime(application.createdAt)}.
        </p>
      </header>

      {submitted === "1" && application.status !== "DRAFT" && (
        <Notice testId="submitted-notice">
          The application has been submitted. It can no longer be changed.
        </Notice>
      )}
      {saved === "1" && application.status === "DRAFT" && (
        <Notice testId="saved-notice">The draft has been saved.</Notice>
      )}

      <ApplicantCard applicant={application.applicant} />

      {canEdit ? (
        <Card>
          <CardHeader>
            <CardTitle>What is being applied for</CardTitle>
            <CardDescription>
              This is a draft. Save changes at any point, or submit it once it
              is complete. You will be asked to confirm before it is
              submitted.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ApplicationForm
              action={saveDraftAction.bind(null, application.id)}
              initial={formForApplication(application)}
              product={application.product}
              mode="draft"
            />
          </CardContent>
        </Card>
      ) : (
        <SubmittedValues application={application} />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Case history</CardTitle>
          <CardDescription>
            Everything that has happened to this application, oldest first.
            Entries are permanent.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CaseHistory entries={application.history} />
        </CardContent>
      </Card>
    </main>
  );
}

/** What was submitted, to read. There is nothing here to change. */
function SubmittedValues({ application }: { application: Application }) {
  const given = (consent: boolean) => (consent ? "Given" : "Not given");

  return (
    <Card data-testid="submitted-values">
      <CardHeader>
        <CardTitle>What was applied for</CardTitle>
        <CardDescription>
          {application.submittedBy && application.submittedAt
            ? `Submitted by ${application.submittedBy.fullName} on ${formatDateTime(application.submittedAt)}.`
            : "Submitted."}{" "}
          The automated decision is the next step and is not built yet, so
          the application waits here.
        </CardDescription>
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
          <Fact
            label="Consent to the credit bureau check"
            value={given(application.consentCreditBureau)}
          />
          <Fact
            label="Consent to data processing"
            value={given(application.consentDataProcessing)}
          />
          <Fact
            label="Terms and conditions"
            value={
              application.termsVersion
                ? `Agreed, version ${application.termsVersion}`
                : given(application.consentTerms)
            }
          />
        </dl>
      </CardContent>
    </Card>
  );
}

function Notice({
  testId,
  children,
}: {
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <p
      role="status"
      data-testid={testId}
      className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm"
    >
      {children}
    </p>
  );
}
