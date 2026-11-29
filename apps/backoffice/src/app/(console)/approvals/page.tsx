import Link from "next/link";
import { ConsolePage } from "@/components/console-page";
import { PageNotice } from "@/components/role-notice";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Counts } from "@/components/look-parts";
import { isEditionTwo } from "@/lib/edition";
import { listApprovals, loadForPage } from "@/lib/lending";
import { approvalCounts } from "@/lib/list-views";
import { systemStatusOnce } from "@/lib/system-status";
import { describeApproval } from "@/lib/review";
import { ScrollHint } from "@/components/scroll-hint";

/**
 * What awaits an approver: the applications recommended to approvers and
 * not yet decided, the longest waiting first. What is shown is what the API
 * holds, with what the API says this approver may do about each.
 */
async function ApprovalsPage() {
  const loaded = await loadForPage(listApprovals);
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="approvals" />;
  }
  const items = loaded.data;
  const editionTwo = isEditionTwo(await systemStatusOnce());

  return (
    <main data-page="approvals" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Approvals</h1>
        <p className="text-sm text-muted-foreground">
          Applications recommended by a loan officer and awaiting a decision,
          the longest waiting first.
        </p>
      </header>

      {/* Edition 2.0 only: counts of the rows listed. */}
      {editionTwo && <Counts counts={approvalCounts(items)} />}

      {items.length === 0 ? (
        <p
          data-testid="no-approvals"
          className="rounded-lg border p-6 text-sm text-muted-foreground"
        >
          Nothing is awaiting approval.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <ScrollHint />
          <div className="overflow-x-auto rounded-lg border">
            <table
              data-testid="approvals-list"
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
                    Recommended
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    By
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    For you
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const described = describeApproval(item);
                  return (
                    <tr
                      key={item.id}
                      data-testid="approval-row"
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
                      <td className="px-4 py-3">
                        <span className="tabular-nums">
                          {described.recommended}
                        </span>
                        <span className="ml-2 inline-flex flex-wrap gap-1">
                          {described.marks.map((mark) => (
                            <Badge key={mark} variant="outline">
                              {mark}
                            </Badge>
                          ))}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {described.by}, {described.waitingSince}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3">{described.standing}</td>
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
export default function Page() {
  return (
    <ConsolePage>
      <ApprovalsPage />
    </ConsolePage>
  );
}
