import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import {
  type ApplicationSummary,
  channelLabel,
  moneyOrDash,
  tenorOrDash,
} from "@/lib/applications";
import { formatDateTime } from "@/lib/format";
import { ScrollHint } from "@/components/scroll-hint";

/**
 * The applications, one to a row. The Channel column is there when the API
 * says which channel an application came through, which it does in edition
 * 2.0 only; in edition 1.0 the table is as it always was.
 */
export function ApplicationsTable({
  applications,
}: {
  applications: ApplicationSummary[];
}) {
  const withChannel = applications.some(
    (application) => application.channel !== undefined,
  );
  return (
    <div className="flex flex-col gap-2">
      <ScrollHint />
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
              {withChannel && (
                <th scope="col" className="px-4 py-2 font-medium">
                  Channel
                </th>
              )}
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
                <td className="px-4 py-3">{application.applicant.fullName}</td>
                {withChannel && (
                  <td data-testid="application-channel" className="px-4 py-3">
                    {application.channel
                      ? channelLabel(application.channel)
                      : "-"}
                  </td>
                )}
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
    </div>
  );
}
