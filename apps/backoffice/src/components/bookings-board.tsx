import Link from "next/link";
import { Counts } from "@/components/look-parts";
import { ScrollHint } from "@/components/scroll-hint";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type BookingItem,
  bookingBlockedText,
  bookingLinks,
  bookingWaitingText,
  describeBookingItem,
} from "@/lib/bookings";
import type { Application } from "@/lib/applications";
import { getApplication, loadForPage } from "@/lib/lending";
import {
  BOOKING_VIEWS,
  bookingCounts,
  bookingGroups,
  checklistSubject,
  rowsInView,
  viewOf,
} from "@/lib/list-views";
import { offerWaitingText } from "@/lib/offers";

/**
 * The Bookings page of edition 2.0, laid out as the prototype's Booking
 * screen: counts of the rows listed, the rows in groups by where their
 * booking stands, and beside them the pre-booking checklist of one
 * application.
 *
 * It shows what the API returned and decides nothing. The rows are the
 * ones the API gave this user; a view only leaves some of them out. The
 * checklist's lines and the acts offered are the API's for this user, and
 * an act leads to the page where it is confirmed (ADR-002 R4).
 */
export async function BookingsBoard({
  items,
  viewName,
  chosenId,
}: {
  items: BookingItem[];
  /** The view named in the address, if any. */
  viewName: string | undefined;
  /** The application whose checklist was asked for, if any. */
  chosenId: string | undefined;
}) {
  const subject = checklistSubject(
    rowsInView(items, viewOf(BOOKING_VIEWS, viewName)),
    chosenId,
  );
  // Read as the signed-in user: the lines and the acts are the API's.
  const loaded = subject
    ? await loadForPage(() => getApplication(subject.id))
    : null;
  return (
    <BookingsBoardView
      items={items}
      viewName={viewName}
      subjectId={subject?.id ?? null}
      panel={
        !subject
          ? { state: "none" }
          : loaded?.state === "loaded"
            ? { state: "shown", application: loaded.data }
            : { state: "not-returned" }
      }
    />
  );
}

/** What the checklist panel has to show. */
export type Panel =
  | { state: "none" }
  | { state: "not-returned" }
  | {
      state: "shown";
      application: Pick<
        Application,
        | "id"
        | "reference"
        | "status"
        | "applicant"
        | "checklist"
        | "bookingActions"
        | "offer"
        | "offerNotPrepared"
      >;
    };

/** The page as drawn, from what has been read. */
export function BookingsBoardView({
  items,
  viewName,
  subjectId,
  panel,
}: {
  items: BookingItem[];
  viewName: string | undefined;
  /** The row the panel is about, marked in its table. */
  subjectId: string | null;
  panel: Panel;
}) {
  const view = viewOf(BOOKING_VIEWS, viewName);
  const shown = rowsInView(items, view);
  const groups = bookingGroups(items, view);
  const withView = view && viewName ? `view=${viewName}&` : "";

  return (
    <main
      data-page={viewName === "queue" && view ? "queue" : "bookings"}
      className="flex flex-col gap-6"
    >
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {view ? view.title : "Bookings"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {view
            ? view.description
            : "Approved applications, from approval to a booked loan. A booking is submitted by a loan operations user and checked by a supervisor."}
        </p>
      </header>

      <Counts counts={bookingCounts(items, view !== null)} />

      {items.length === 0 && (
        <p
          data-testid="no-bookings"
          className="rounded-lg border p-6 text-sm text-muted-foreground"
        >
          There is nothing to book yet. An application appears here once it is
          approved.
        </p>
      )}

      <div className="wb-split">
        <div className="wb-stack">
          {groups.map((group) => (
            <Card key={group.id} data-testid={`bookings-${group.id}`}>
              <CardHeader>
                <CardTitle>{group.title}</CardTitle>
              </CardHeader>
              {group.rows.length === 0 ? (
                <p className="wb-empty">{group.empty}</p>
              ) : (
                <div className="wb-flush flex flex-col gap-2">
                  <ScrollHint />
                  <div className="overflow-x-auto">
                    <table
                      aria-label={group.title}
                      data-testid="bookings-list"
                      className="w-full min-w-[34rem] text-left text-sm"
                    >
                      <thead>
                        <tr>
                          <th scope="col">Applicant</th>
                          <th scope="col">Approved terms</th>
                          <th scope="col">Status</th>
                          <th scope="col">Last change</th>
                          {/* Named for a screen reader; nothing is drawn. */}
                          <th scope="col" aria-label="Checklist" />
                        </tr>
                      </thead>
                      <tbody>
                        {group.rows.map((item) => {
                          const described = describeBookingItem(item);
                          return (
                            <tr
                              key={item.id}
                              data-testid="booking-row"
                              className={
                                subjectId === item.id ? "wb-chosen" : undefined
                              }
                            >
                              <td>
                                <b>{item.applicant.fullName}</b>
                                <br />
                                <Link
                                  id={`reference-${item.id}`}
                                  href={`/applications/${item.id}`}
                                >
                                  {item.reference}
                                </Link>
                              </td>
                              <td className="tabular-nums">
                                {described.terms}
                              </td>
                              <td>
                                <StatusBadge status={item.status} />
                                <small className="wb-under">
                                  {described.standing}
                                </small>
                              </td>
                              <td className="wb-when">{described.changed}</td>
                              <td>
                                <Link
                                  href={`/bookings?${withView}open=${item.id}`}
                                  scroll={false}
                                  // Every row's link is named alike; which
                                  // application it is for is its description.
                                  aria-describedby={`reference-${item.id}`}
                                  className="wb-rowlink"
                                >
                                  Checklist
                                </Link>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </Card>
          ))}
          {view && shown.length === 0 && items.length > 0 && (
            <p data-testid="view-empty" className="wb-empty">
              {view.empty}
            </p>
          )}
        </div>
        <div className="wb-stack">
          <ChecklistPanel panel={panel} />
        </div>
      </div>
    </main>
  );
}

/**
 * The pre-booking checklist of one application as the API returned it to
 * the signed-in user, with the booking acts the API allows that user.
 */
function ChecklistPanel({ panel }: { panel: Panel }) {
  if (panel.state !== "shown") {
    return (
      <Card data-testid="checklist-panel">
        <CardHeader>
          <CardTitle>Pre-booking checklist</CardTitle>
        </CardHeader>
        <p data-testid="panel-empty" className="wb-empty">
          {panel.state === "none"
            ? "No application is ready to book or waiting for its check. Choose Checklist on a row to see its lines."
            : "The lending service did not return this application."}
        </p>
      </Card>
    );
  }

  const { application } = panel;
  const lines = application.checklist ?? [];
  const links = bookingLinks(application.id, application.bookingActions);
  const blocked = bookingBlockedText(application.bookingActions);
  const waiting =
    bookingWaitingText(
      application.status,
      application.bookingActions,
      application.offer !== undefined,
    ) ?? offerWaitingText(application);

  return (
    <Card data-testid="checklist-panel">
      <CardHeader>
        <CardTitle>
          Pre-booking checklist ·{" "}
          <span data-testid="panel-applicant">
            {application.applicant.fullName}
          </span>
        </CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-2">
          <Link
            href={`/applications/${application.id}`}
            data-testid="panel-open"
            className="font-mono underline-offset-4 hover:underline"
          >
            Open {application.reference}
          </Link>
          <StatusBadge status={application.status} />
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {lines.length === 0 ? (
          <p data-testid="panel-no-checklist" className="text-sm">
            This application has no checklist.
          </p>
        ) : (
          <ul data-testid="panel-checklist" className="flex flex-col">
            {lines.map((line) => (
              <li
                key={line.id}
                data-testid="panel-line"
                data-met={line.met ? "yes" : "no"}
                className="wb-rr"
              >
                <b>{line.label}</b>
                <span className="wb-v">
                  {line.met ? "Met" : "Not met"}. {line.detail}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="wb-note">
          Checking a booking opens the loan account in core banking and releases
          the funds. Nobody checks their own booking.
        </p>
        {waiting && (
          <p data-testid="panel-waiting" className="text-sm">
            {waiting}
          </p>
        )}
        {blocked && (
          <p data-testid="panel-blocked" className="text-sm">
            {blocked}
          </p>
        )}
        {links.length > 0 && (
          <div data-testid="panel-acts" className="flex flex-wrap gap-3">
            {links.map((link) => (
              <Button key={link.href} asChild>
                <Link href={link.href}>{link.label}</Link>
              </Button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
