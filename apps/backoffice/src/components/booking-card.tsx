import Link from "next/link";
import { Fact } from "@/components/applicant-card";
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
  bookingBlockedText,
  bookingLinks,
  bookingWaitingText,
  describeBooking,
  describeDisbursement,
  describeFailure,
  describeLoan,
  earlierAttemptText,
} from "@/lib/bookings";
import { ScrollHint } from "@/components/scroll-hint";

/** Marks what a simulated service produced, wherever it is shown. */
function Simulated() {
  return <Badge variant="outline">Simulated</Badge>;
}

/**
 * The booking of an approved application, on the application page: the
 * booking and who prepared and checked it, a failure and what a retry will
 * do, the loan account with every instalment, the disbursement, and the
 * acts the API allows the signed-in user, each leading to a page of its own
 * where it is confirmed.
 *
 * Nothing here decides who may do what, and nothing here calculates: the
 * links come from what the API stated for this user, and every amount is
 * the one the API returned (ADR-001 R5, ADR-002 R4).
 */
export function BookingCard({
  application,
}: {
  application: Pick<
    Application,
    | "id"
    | "status"
    | "booking"
    | "loanAccount"
    | "disbursement"
    | "bookingActions"
    | "offer"
  >;
}) {
  const { booking, loanAccount, disbursement, bookingActions, status } =
    application;
  const links = bookingLinks(application.id, bookingActions);
  const blocked = bookingBlockedText(bookingActions);
  // Edition 2.0 returns an offer part with every application; edition 1.0
  // returns none.
  const waiting = bookingWaitingText(
    status,
    bookingActions,
    application.offer !== undefined,
  );
  if (!booking && !loanAccount && links.length === 0 && !waiting) return null;

  const described = booking && describeBooking(booking);
  const failure =
    status === "BOOKING_FAILED" && booking?.lastFailure
      ? describeFailure(booking.lastFailure)
      : null;
  const earlier =
    status === "BOOKED" && booking?.lastFailure ? booking.lastFailure : null;
  const loan = loanAccount && describeLoan(loanAccount);
  const released = disbursement && describeDisbursement(disbursement);

  return (
    <Card data-testid="booking-card">
      <CardHeader>
        <CardTitle>Booking</CardTitle>
        <CardDescription>
          An approved application is submitted for booking by a loan operations
          user and checked by a supervisor. Checking it opens the loan account
          in core banking and releases the funds. Nobody checks their own
          booking.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {failure && (
          <section
            role="alert"
            data-testid="booking-failure"
            className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-medium text-destructive">Booking failed</h3>
              {failure.simulated && <Simulated />}
            </div>
            <p data-testid="booking-failure-what">{failure.what}</p>
            <p data-testid="booking-failure-retry">{failure.retry}</p>
            <p className="text-xs text-muted-foreground">{failure.when}</p>
          </section>
        )}

        {described && (
          <section data-testid="booking" className="flex flex-col gap-3">
            <h3 className="text-sm font-medium">The booking</h3>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Fact
                label={status === "BOOKED" ? "Booked" : "To be booked"}
                value={described.terms}
              />
              <Fact label="Attempts" value={described.attempts} />
              <Fact label="Prepared" value={described.made} />
              <Fact label="Checked" value={described.checked} />
            </dl>
            <p className="text-xs text-muted-foreground">
              Idempotency key{" "}
              <code data-testid="booking-key" className="break-all">
                {described.key}
              </code>
              . Every attempt is sent with this key, so a repeated request opens
              no second account and releases no funds twice.
            </p>
            {earlier && (
              <p
                data-testid="booking-earlier-attempt"
                className="flex flex-wrap items-center gap-2 text-sm"
              >
                {earlierAttemptText(earlier)}
                {earlier.mode === "simulated" && <Simulated />}
              </p>
            )}
          </section>
        )}

        {loan && (
          <section data-testid="loan-account" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-medium">Loan account</h3>
              {loan.simulated && <Simulated />}
            </div>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Fact label="Core account reference" value={loan.reference} />
              <Fact label="Opened on" value={loan.openedOn} />
              <Fact label="Terms" value={loan.terms} />
              <Fact label="Interest" value={loan.interest} />
              <Fact label="Total to repay" value={loan.total} />
              <Fact label="Recorded in lending" value={loan.bookedAt} />
            </dl>
            <p className="text-xs text-muted-foreground">
              Opened and calculated by {loan.provider}. Lending stores these
              figures as the core returned them and calculates none of them.
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-medium">
                Repayment schedule: {loan.instalments}
              </h3>
              {loan.simulated && <Simulated />}
            </div>
            <ScrollHint />
            <div className="overflow-x-auto rounded-lg border">
              <table
                aria-label="Repayment schedule"
                data-testid="repayment-schedule"
                className="w-full text-left text-sm tabular-nums"
              >
                <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-2 font-medium">
                      No.
                    </th>
                    <th scope="col" className="px-4 py-2 font-medium">
                      Due
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      Principal
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      Interest
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      Instalment
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loan.rows.map((row) => (
                    <tr
                      key={row.number}
                      data-testid="instalment-row"
                      data-differs={row.differs ? "true" : undefined}
                      className={
                        row.differs
                          ? "border-b bg-muted/40 font-medium last:border-b-0"
                          : "border-b last:border-b-0"
                      }
                    >
                      <td className="px-4 py-2">{row.number}</td>
                      <td className="px-4 py-2">{row.dueDate}</td>
                      <td className="px-4 py-2 text-right">{row.principal}</td>
                      <td className="px-4 py-2 text-right">{row.interest}</td>
                      <td className="px-4 py-2 text-right">{row.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {loan.lastInstalmentNote && (
              <p data-testid="last-instalment-note" className="text-sm">
                {loan.lastInstalmentNote}
              </p>
            )}
          </section>
        )}

        {released && (
          <section data-testid="disbursement" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-medium">Disbursement</h3>
              {released.simulated && <Simulated />}
            </div>
            {released.releasedTo && (
              <p data-testid="disbursement-account" className="text-sm">
                {released.releasedTo}
              </p>
            )}
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Fact label="Disbursed" value={released.amount} />
              <Fact label="Disbursement reference" value={released.reference} />
              <Fact label="Released" value={released.releasedAt} />
              <Fact label="By" value={released.provider} />
            </dl>
          </section>
        )}

        {(links.length > 0 || blocked || waiting) && (
          <section
            data-testid="booking-actions"
            className="flex flex-col gap-3 rounded-md border p-4"
          >
            {waiting && (
              <p data-testid="booking-waiting" className="text-sm">
                {waiting}
              </p>
            )}
            {blocked && (
              <p data-testid="booking-blocked" className="text-sm">
                {blocked}
              </p>
            )}
            {links.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {links.map((link) => (
                  <Button key={link.href} asChild>
                    <Link href={link.href}>{link.label}</Link>
                  </Button>
                ))}
              </div>
            )}
            {links.length > 0 && (
              <p className="text-xs text-muted-foreground">
                This opens a page where you confirm it. Nothing happens before
                that.
              </p>
            )}
          </section>
        )}
      </CardContent>
    </Card>
  );
}
