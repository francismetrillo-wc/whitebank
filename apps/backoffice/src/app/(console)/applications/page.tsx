import { ConsolePage } from "@/components/console-page";
import Link from "next/link";
import { PageNotice } from "@/components/role-notice";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { moneyOrDash, tenorOrDash } from "@/lib/applications";
import { formatDateTime } from "@/lib/format";
import { listApplications, loadForPage } from "@/lib/lending";

/** Every application, newest first. What is shown is what the API holds. */
async function ApplicationsPage() {
  const loaded = await loadForPage(listApplications);
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="applications" />;
  }
  const applications = loaded.data;

  return (
    <main className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Applications
          </h1>
          <p className="text-sm text-muted-foreground">
            Personal loan applications, newest first.
          </p>
        </div>
        <Button asChild>
          <Link href="/applications/new">New application</Link>
        </Button>
      </header>

      {applications.length === 0 ? (
        <p
          data-testid="no-applications"
          className="rounded-lg border p-6 text-sm text-muted-foreground"
        >
          There are no applications yet. Start one with New application.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table
            data-testid="applications-list"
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
                  Amount
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Tenor
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Created
                </th>
              </tr>
            </thead>
            <tbody>
              {applications.map((application) => (
                <tr
                  key={application.id}
                  data-testid="application-row"
                  className="border-b last:border-b-0"
                >
                  <td className="px-4 py-3 font-medium">
                    <Link
                      href={`/applications/${application.id}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {application.reference}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {application.applicant.fullName}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {moneyOrDash(application.requestedAmountCentavos)}
                  </td>
                  <td className="px-4 py-3">
                    {tenorOrDash(application.requestedTenorMonths)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={application.status} />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatDateTime(application.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page() {
  return (
    <ConsolePage>
      <ApplicationsPage />
    </ConsolePage>
  );
}
