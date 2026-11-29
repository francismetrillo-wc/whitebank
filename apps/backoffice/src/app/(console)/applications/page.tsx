import { ApplicationsTable } from "@/components/applications-table";
import { ConsolePage } from "@/components/console-page";
import Link from "next/link";
import { PageNotice } from "@/components/role-notice";
import { Button } from "@/components/ui/button";
import { Counts } from "@/components/look-parts";
import { isEditionTwo } from "@/lib/edition";
import { listApplicationsOnce, loadForPage } from "@/lib/lending";
import {
  APPLICATION_VIEWS,
  applicationCounts,
  rowsInView,
  viewOf,
} from "@/lib/list-views";
import { systemStatusOnce } from "@/lib/system-status";

/** One value of a query parameter, however many times it was given. */
const one = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/** Every application, newest first. What is shown is what the API holds. */
async function ApplicationsPage({ searchParams }: PageProps<"/applications">) {
  const loaded = await loadForPage(listApplicationsOnce);
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="applications" />;
  }
  const everyApplication = loaded.data;

  // Edition 2.0 only: counts of the rows listed, and a view of them. A
  // view leaves rows out for the eye; the API gave this user every one.
  const editionTwo = isEditionTwo(await systemStatusOnce());
  const viewName = editionTwo ? one((await searchParams).view) : undefined;
  const view = viewOf(APPLICATION_VIEWS, viewName);
  const applications = rowsInView(everyApplication, view);

  return (
    <main
      data-page={view ? "queue" : "applications"}
      className="flex flex-col gap-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {view ? view.title : "Applications"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {view
              ? view.description
              : "Personal loan applications, newest first."}
          </p>
        </div>
        <Button asChild>
          <Link href="/applications/new">New application</Link>
        </Button>
      </header>

      {editionTwo && (
        <Counts counts={applicationCounts(everyApplication, view !== null)} />
      )}

      {everyApplication.length === 0 ? (
        <p
          data-testid="no-applications"
          className="rounded-lg border p-6 text-sm text-muted-foreground"
        >
          There are no applications yet. Start one with New application.
        </p>
      ) : view && applications.length === 0 ? (
        <p
          data-testid="view-empty"
          className="rounded-lg border p-6 text-sm text-muted-foreground"
        >
          {view.empty}
        </p>
      ) : (
        <ApplicationsTable applications={applications} />
      )}
    </main>
  );
}

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page(props: PageProps<"/applications">) {
  return (
    <ConsolePage>
      <ApplicationsPage {...props} />
    </ConsolePage>
  );
}
