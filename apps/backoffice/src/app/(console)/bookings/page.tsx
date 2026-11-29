import Link from "next/link";
import { ConsolePage } from "@/components/console-page";
import { PageNotice } from "@/components/role-notice";
import { StatusBadge } from "@/components/status-badge";
import { describeBookingItem } from "@/lib/bookings";
import { BookingsBoard } from "@/components/bookings-board";
import { isEditionTwo } from "@/lib/edition";
import { listBookingsOnce, loadForPage } from "@/lib/lending";
import { systemStatusOnce } from "@/lib/system-status";
import { ScrollHint } from "@/components/scroll-hint";

/** One value of a query parameter, however many times it was given. */
const one = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/**
 * What loan operations work on: every application that is approved or
 * further along towards being booked, the one changed most recently first.
 * What is shown is what the API holds; what each user may do about an
 * application is on its own page.
 */
async function BookingsPage({ searchParams }: PageProps<"/bookings">) {
  const loaded = await loadForPage(listBookingsOnce);
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="bookings" />;
  }
  const items = loaded.data;

  // Edition 2.0 lays the same rows out as the prototype's Booking screen.
  if (isEditionTwo(await systemStatusOnce())) {
    const query = await searchParams;
    return (
      <BookingsBoard
        items={items}
        viewName={one(query.view)}
        chosenId={one(query.open)}
      />
    );
  }

  return (
    <main data-page="bookings" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Bookings</h1>
        <p className="text-sm text-muted-foreground">
          Approved applications, from approval to a booked loan, the latest
          change first. A booking is submitted by a loan operations user and
          checked by a supervisor.
        </p>
      </header>

      {items.length === 0 ? (
        <p
          data-testid="no-bookings"
          className="rounded-lg border p-6 text-sm text-muted-foreground"
        >
          There is nothing to book yet. An application appears here once it is
          approved.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <ScrollHint />
          <div className="overflow-x-auto rounded-lg border">
            <table
              aria-label="Bookings"
              data-testid="bookings-list"
              className="w-full text-left text-sm"
            >
              <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Reference
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Applicant
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Approved terms
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Booking
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Last change
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const described = describeBookingItem(item);
                  return (
                    <tr
                      key={item.id}
                      data-testid="booking-row"
                      className="border-b last:border-b-0"
                    >
                      <td className="px-4 py-3 font-medium">
                        <Link
                          href={`/applications/${item.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {item.reference}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{item.applicant.fullName}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {described.terms}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3">{described.standing}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {described.changed}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
}

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page(props: PageProps<"/bookings">) {
  return (
    <ConsolePage>
      <BookingsPage {...props} />
    </ConsolePage>
  );
}
