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
import {
  BOOKING_ACT_WORDS,
  bookedTermsText,
  bookingActionOf,
  describeFailure,
  isBookingAct,
} from "@/lib/bookings";
import { getApplication, loadForPage } from "@/lib/lending";
import { bookingAction } from "../../../booking-actions";

/**
 * The confirmation of a booking act: submit for booking, check and book, or
 * retry. Opening this page does nothing. It names the applicant and the
 * terms, says what the act will do, and has the one button that does it.
 */
async function BookingActPage({
  params,
}: PageProps<"/applications/[id]/booking/[act]">) {
  const { id, act } = await params;
  const loaded = await loadForPage(() => getApplication(id));
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="this application" />;
  }

  const application = loaded.data;
  const applicationPath = `/applications/${application.id}`;
  // The act comes from the address, so it is not trusted; and the API says
  // whether this user may take it now. Otherwise there is nothing to
  // confirm, and the application's page shows how things stand and why.
  if (
    !isBookingAct(act) ||
    !application.bookingActions.actions.includes(bookingActionOf(act)) ||
    !application.approvedTerms
  ) {
    redirect(applicationPath);
  }
  const words = BOOKING_ACT_WORDS[act];
  // What is booked: the booking's own terms once there is one, and the
  // approved terms it will copy before that.
  const terms = application.booking
    ? bookedTermsText(application.booking)
    : bookedTermsText(application.approvedTerms);
  const failure =
    act === "retry" && application.booking?.lastFailure
      ? describeFailure(application.booking.lastFailure)
      : null;

  return (
    <main className="flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {words.question(application.reference)}
        </h1>
        <p
          data-testid="act-consequence"
          className="text-sm text-muted-foreground"
        >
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
            <Fact label="To be booked" value={terms} />
            <Fact
              label="Grade"
              value={`Grade ${application.approvedTerms.grade}`}
            />
            {application.booking && (
              <Fact
                label="Submitted for booking by"
                value={application.booking.madeBy.fullName}
              />
            )}
            {failure && <Fact label="What failed" value={failure.what} />}
          </dl>
        </CardContent>
      </Card>

      <form
        action={bookingAction.bind(null, application.id, act)}
        data-testid="booking-act-form"
        className="flex flex-wrap gap-3"
      >
        <PendingButton pendingLabel={words.pending}>
          {words.confirm}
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
  props: PageProps<"/applications/[id]/booking/[act]">,
) {
  return (
    <ConsolePage>
      <BookingActPage {...props} />
    </ConsolePage>
  );
}
