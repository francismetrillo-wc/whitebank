import { redirect } from "next/navigation";
import { Fact } from "@/components/applicant-card";
import { ConsolePage } from "@/components/console-page";
import { ApproverActForm } from "@/components/review-forms";
import { PageNotice } from "@/components/role-notice";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { moneyOrDash, tenorOrDash } from "@/lib/applications";
import { getApplication, listReviewReasons, loadForPage } from "@/lib/lending";
import {
  ACT_WORDS,
  actionOf,
  authorityText,
  isApproverAct,
  recommendedText,
} from "@/lib/review";
import { approverAction } from "../../../review-actions";

/**
 * The confirmation of an approver's act: approve, decline, return or
 * escalate. Opening this page does nothing. It says what the act will do,
 * holds what the act needs, and has the one button that does it.
 */
async function ApproverActPage({
  params,
}: PageProps<"/applications/[id]/review/[act]">) {
  const { id, act } = await params;
  const loaded = await loadForPage(async () => ({
    application: await getApplication(id),
    reasons: await listReviewReasons(),
  }));
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="this application" />;
  }

  const { application, reasons } = loaded.data;
  const applicationPath = `/applications/${application.id}`;
  // The act comes from the address, so it is not trusted; and the API says
  // whether this user may take it now. Otherwise there is nothing to
  // confirm, and the application's page shows how things stand and why.
  if (
    !isApproverAct(act) ||
    !application.review.actions.includes(actionOf(act)) ||
    !application.recommendation
  ) {
    redirect(applicationPath);
  }
  const words = ACT_WORDS[act];
  const authority = authorityText(application.review);

  return (
    <main className="flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {words.question(application.reference)}
        </h1>
        <p data-testid="act-consequence" className="text-sm text-muted-foreground">
          {words.consequence}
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
              label="Recommended"
              value={recommendedText(application.recommendation)}
            />
            <Fact
              label="Recommended by"
              value={application.recommendation.recommendedBy.fullName}
            />
            <Fact
              label="Applied for"
              value={`${moneyOrDash(application.requestedAmountCentavos)} over ${tenorOrDash(application.requestedTenorMonths)}`}
            />
            {authority && <Fact label="Your authority" value={authority} />}
          </dl>
        </CardContent>
      </Card>

      <ApproverActForm
        act={act}
        action={approverAction.bind(null, application.id, act)}
        reasons={reasons}
        backHref={applicationPath}
      />
    </main>
  );
}

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page(
  props: PageProps<"/applications/[id]/review/[act]">,
) {
  return (
    <ConsolePage>
      <ApproverActPage {...props} />
    </ConsolePage>
  );
}
