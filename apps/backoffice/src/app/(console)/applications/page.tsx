import { ApplicationsTable } from "@/components/applications-table";
import { ConsolePage } from "@/components/console-page";
import Link from "next/link";
import { PageNotice } from "@/components/role-notice";
import { Button } from "@/components/ui/button";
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
        <ApplicationsTable applications={applications} />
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
