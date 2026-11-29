import Link from "next/link";
import { ApplicantCard, Fact } from "@/components/applicant-card";
import { ApplicationForm } from "@/components/application-form";
import { BookingCard } from "@/components/booking-card";
import { OfferCard } from "@/components/offer-card";
import { CaseHistory } from "@/components/case-history";
import { ConsolePage } from "@/components/console-page";
import { Stages } from "@/components/look-parts";
import { DecisionPanel } from "@/components/decision-panel";
import { Notice } from "@/components/notice";
import { PendingButton } from "@/components/pending-button";
import { ReviewCard } from "@/components/review-card";
import { StatementsCard } from "@/components/statements-card";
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
  arrivalSentence,
  channelLabel,
  moneyOrDash,
  tenorOrDash,
} from "@/lib/applications";
import { bookingNotice } from "@/lib/bookings";
import { stagesFor } from "@/lib/console-look";
import { isEditionTwo } from "@/lib/edition";
import { offerNotice } from "@/lib/offers";
import {
  type Decision,
  decisionBasis,
  describeDecision,
  outcomeLabel,
  replayNotice,
  runDecisionOffer,
  runNotice,
} from "@/lib/decisions";
import { formatDateTime } from "@/lib/format";
import {
  getApplication,
  listDecisions,
  loadForPage,
  replayForPage,
} from "@/lib/lending";
import { workFor } from "@/lib/navigation";
import { reviewNotice } from "@/lib/review";
import { statementNotice } from "@/lib/statements";
import { getCurrentUser } from "@/lib/session";
import { systemStatusOnce } from "@/lib/system-status";
import { runDecisionAction, saveDraftAction } from "../actions";
import { prepareOfferAction } from "../offer-actions";
import { runStatementAnalysisAction } from "../statement-actions";

/** One value of a query parameter, however many times it was given. */
const one = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/**
 * One application: who it is for, what is asked, its status, its decision,
 * its review, its booking and its history. A draft is shown as a form. Anything past a draft is
 * shown read-only, with nothing to edit and no submit button.
 */
async function ApplicationPage({
  params,
  searchParams,
}: PageProps<"/applications/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  const loaded = await loadForPage(() => getApplication(id));
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="this application" />;
  }

  const application = loaded.data;
  const { canEdit } = applicationActions(application.status);
  const path = `/applications/${application.id}`;

  // The API has already decided that this user may see this application.
  // The role is used here only to choose what to offer: the decision's
  // records, its replay and its run are routes for loan officers, so no
  // other role is shown a link the API would refuse.
  const user = await getCurrentUser();
  const isOfficer = user.role === "LOAN_OFFICER";
  const back = workFor(user.role)[0] ?? { href: "/", label: "Start" };

  // The application carries its latest decision. The others are read only
  // when there are others.
  const decisions: Decision[] =
    isOfficer && application.decisionCount > 1
      ? await listDecisions(application.id)
      : application.decision
        ? [application.decision]
        : [];
  // A replay stores nothing, so it is asked for as the page is drawn: what
  // the page says about it is what the API has just answered.
  const replayId = isOfficer ? one(query.replay) : undefined;
  const replay = replayId ? await replayForPage(decisions, replayId) : null;
  const replayed = replay && replayNotice(replay);
  const ran = runNotice(one(query.run));
  const reviewed = reviewNotice(one(query.review), application.review);
  const offerProblem = offerNotice(one(query.offer));
  const statementProblem = statementNotice(one(query.statements));
  const bookingProblem = bookingNotice(
    one(query.booking),
    application.bookingActions,
  );
  const offer = isOfficer ? runDecisionOffer(application) : null;
  const submitted = one(query.submitted);
  const editionTwo = isEditionTwo(await systemStatusOnce());

  // The parts of the page, written once. Edition 1.0 puts them one under
  // another, as it always has; edition 2.0 puts them in two columns.
  const applicantCard = <ApplicantCard applicant={application.applicant} />;
  const asked = canEdit ? (
    <Card>
      <CardHeader>
        <CardTitle>What is being applied for</CardTitle>
        <CardDescription>
          This is a draft. Save changes at any point, or submit it once it is
          complete. You will be asked to confirm before it is submitted.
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
  );
  const decisionCard = !canEdit && (
    <Card data-testid="decision-card">
      <CardHeader>
        <CardTitle>Decision</CardTitle>
        <CardDescription>
          {decisionBasis(application.decision)} The decision shown is the latest
          one.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {replayed && (
          <Notice testId="replay-result" tone={replayed.tone}>
            {replayed.text}
          </Notice>
        )}
        {application.decision ? (
          <DecisionPanel
            decision={application.decision}
            replayHref={
              isOfficer ? `${path}?replay=${application.decision.id}` : null
            }
          />
        ) : (
          <p data-testid="no-decision" className="text-sm">
            No decision has been made for this application.
          </p>
        )}
        {offer && (
          <form
            action={runDecisionAction.bind(null, application.id)}
            data-testid="run-decision"
            className="flex flex-col gap-3 rounded-md border p-4"
          >
            <p className="text-sm">{offer.explanation}</p>
            <div>
              <PendingButton pendingLabel="Running the decision…">
                {offer.label}
              </PendingButton>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
  const reviewCard = (
    <ReviewCard
      applicationId={application.id}
      approvedTerms={application.approvedTerms}
      recommendation={application.recommendation}
      recommendationCount={application.recommendationCount}
      review={application.review}
    />
  );
  const offerCards = (
    <OfferCard
      application={application}
      prepareAction={prepareOfferAction.bind(null, application.id)}
    />
  );
  const bookingCard = <BookingCard application={application} />;
  const allDecisions = decisions.length > 1 && (
    <Card data-testid="decision-list">
      <CardHeader>
        <CardTitle>All decisions</CardTitle>
        <CardDescription>
          Every decision made for this application, oldest first. A decision is
          never replaced: running it again adds another.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-4">
          {decisions.map((decision) => {
            const view = describeDecision(decision);
            return (
              <li
                key={decision.id}
                data-testid="decision-row"
                className="flex flex-col gap-1 border-l-2 pl-4 text-sm"
              >
                <p>
                  <span className="font-medium">{view.title}</span>
                  {": "}
                  {view.outcome}. {view.score}
                  {view.scored ? "." : ""}
                </p>
                {view.reasons.length > 0 && (
                  <p className="text-muted-foreground">
                    {view.reasons.map((reason) => reason.text).join(" ")}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {view.policy} · {view.decidedAt} ·{" "}
                  <Link
                    href={`${path}?replay=${decision.id}`}
                    prefetch={false}
                    className="underline underline-offset-4"
                  >
                    Replay
                  </Link>
                </p>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
  const historyCard = (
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
  );

  return (
    <main data-page="application" className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Link
          href={back.href}
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          ← {back.label}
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
          {application.product.name} for {application.applicant.fullName}.{" "}
          <span data-testid="application-arrival">
            {arrivalSentence(application)}
          </span>
          {application.channel && (
            <>
              {" "}
              Channel:{" "}
              <span data-testid="application-channel">
                {channelLabel(application.channel)}
              </span>
              .
            </>
          )}
        </p>
      </header>

      {/* Edition 2.0 only: how far the application has come. */}
      {editionTwo && <Stages stages={stagesFor(application)} />}

      {submitted === "1" && application.status !== "DRAFT" && (
        <Notice testId="submitted-notice">
          {application.decision
            ? `The application has been submitted and decided: ${outcomeLabel(application.decision.outcome).toLowerCase()}. It can no longer be changed.`
            : "The application has been submitted, but its decision did not run. It can no longer be changed."}
        </Notice>
      )}
      {one(query.submit) === "failed" && (
        <Notice testId="submit-failed-notice" tone="bad">
          The lending service failed while the application was being submitted.
          This page shows the application as it is now.
        </Notice>
      )}
      {one(query.saved) === "1" && application.status === "DRAFT" && (
        <Notice testId="saved-notice">The draft has been saved.</Notice>
      )}
      {ran && (
        <Notice testId="run-notice" tone={ran.tone}>
          {ran.text}
        </Notice>
      )}
      {reviewed && (
        <Notice testId="review-notice" tone={reviewed.tone}>
          {reviewed.text}
        </Notice>
      )}
      {bookingProblem && (
        <Notice testId="booking-notice" tone={bookingProblem.tone}>
          {bookingProblem.text}
        </Notice>
      )}
      {offerProblem && (
        <Notice testId="offer-notice" tone={offerProblem.tone}>
          {offerProblem.text}
        </Notice>
      )}
      {statementProblem && (
        <Notice testId="statement-notice" tone={statementProblem.tone}>
          {statementProblem.text}
        </Notice>
      )}

      {editionTwo ? (
        // What was asked and decided at the left; what happens next and
        // the history at the right. A booked loan's account and schedule
        // need the width, so the booking moves left once there is one.
        <div data-testid="case-columns" className="wb-split">
          <div data-testid="case-main" className="wb-stack">
            {application.loanAccount && bookingCard}
            {decisionCard}
            {asked}
            {applicantCard}
            {allDecisions}
          </div>
          <div data-testid="case-side" className="wb-stack">
            {/* Edition 2.0 only: draws nothing when an application carries
                no statements part. */}
            <StatementsCard
              application={application}
              runAnalysisAction={runStatementAnalysisAction.bind(
                null,
                application.id,
              )}
            />
            {reviewCard}
            {!application.loanAccount && bookingCard}
            {offerCards}
            {historyCard}
          </div>
        </div>
      ) : (
        <>
          {applicantCard}
          {asked}
          {decisionCard}
          {reviewCard}
          {offerCards}
          {bookingCard}
          {allDecisions}
          {historyCard}
        </>
      )}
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
          It can no longer be changed.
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

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page(props: PageProps<"/applications/[id]">) {
  return (
    <ConsolePage>
      <ApplicationPage {...props} />
    </ConsolePage>
  );
}
