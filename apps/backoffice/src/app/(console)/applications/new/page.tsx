import { ConsolePage } from "@/components/console-page";
import Link from "next/link";
import { ApplicantCard } from "@/components/applicant-card";
import { ApplicationForm } from "@/components/application-form";
import { PageNotice } from "@/components/role-notice";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formForApplicant } from "@/lib/application-form";
import type { Applicant } from "@/lib/applications";
import { formatCentavos } from "@/lib/format";
import { listApplicants, listProducts, loadForPage } from "@/lib/lending";
import { createDraftAction } from "../actions";

/**
 * Starting an application takes two steps, each a page. First choose the
 * applicant. Then the form opens for that applicant, with the income and
 * obligations on file already filled in.
 *
 * The chosen applicant is in the address (`?applicantId=`), so the server
 * fills the form in and nothing depends on a script running in the browser.
 */
async function NewApplicationPage({
  searchParams,
}: PageProps<"/applications/new">) {
  const { applicantId } = await searchParams;
  const loaded = await loadForPage(async () => ({
    applicants: await listApplicants(),
    products: await listProducts(),
  }));
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="applications" />;
  }

  const { applicants, products } = loaded.data;
  const product = products[0];
  const applicant = applicants.find((each) => each.id === applicantId);

  if (!applicant || !product) {
    return <ChooseApplicant applicants={applicants} />;
  }

  return (
    <main data-page="new" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          New application
        </h1>
        <p className="text-sm text-muted-foreground">
          {product.name} for {applicant.fullName}.{" "}
          <Link
            href="/applications/new"
            className="underline underline-offset-4"
          >
            Choose a different applicant
          </Link>
        </p>
      </header>

      <ApplicantCard applicant={applicant} />

      <Card>
        <CardHeader>
          <CardTitle>What is being applied for</CardTitle>
          <CardDescription>
            Save a draft at any point. It can be completed later.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ApplicationForm
            action={createDraftAction.bind(null, applicant.id)}
            initial={formForApplicant(applicant)}
            product={product}
            mode="new"
          />
        </CardContent>
      </Card>
    </main>
  );
}

function ChooseApplicant({ applicants }: { applicants: Applicant[] }) {
  return (
    <main data-page="new" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          New application
        </h1>
        <p className="text-sm text-muted-foreground">
          Choose the applicant. All applicants are synthetic demo data.
        </p>
      </header>

      <ul data-testid="applicant-choices" className="grid gap-3 sm:grid-cols-2">
        {applicants.map((applicant) => (
          <li key={applicant.id}>
            <Link
              href={`/applications/new?applicantId=${applicant.id}`}
              data-testid="applicant-choice"
              className="flex h-full flex-col gap-1 rounded-lg border p-4 hover:bg-accent"
            >
              <span className="font-medium">{applicant.fullName}</span>
              <span className="text-sm text-muted-foreground">
                {applicant.employerName}
              </span>
              <span className="text-xs text-muted-foreground">
                {applicant.reference} · income on file{" "}
                {formatCentavos(applicant.monthlyIncomeCentavos)} a month
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page(props: PageProps<"/applications/new">) {
  return (
    <ConsolePage>
      <NewApplicationPage {...props} />
    </ConsolePage>
  );
}
