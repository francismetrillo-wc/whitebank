import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getSystemStatus } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

/**
 * Server component: asks the API for its health on every request.
 *
 * The `testId` on each row is what the QA automation in qa/tests reads, so a
 * test checks "the API row says Running" and not "the word Running appears
 * somewhere on the page".
 */
export async function SystemStatusCard() {
  const status = await getSystemStatus();

  if (!status.reachable) {
    return (
      <StatusFrame description="The staff console could not reach the API.">
        <dl className="flex flex-col gap-3">
          <Row label="API" testId="status-api">
            <Badge variant="destructive">Not reachable</Badge>
          </Row>
        </dl>
        <p
          role="alert"
          data-testid="status-problem"
          className="text-sm text-destructive"
        >
          {status.reason}
        </p>
      </StatusFrame>
    );
  }

  const { health } = status;
  return (
    <StatusFrame description="The API and its database are reachable.">
      <dl className="flex flex-col gap-3">
        <Row label="API" testId="status-api">
          <Badge>Running</Badge>
        </Row>
        <Row label="Database" testId="status-database">
          <Badge>Connected</Badge>
        </Row>
        <Row label="Environment" testId="status-environment">
          <Badge variant="outline">{health.environment}</Badge>
        </Row>
        <Row label="External services" testId="status-external-services">
          {/* Bureau, screening, core banking and disbursement are simulators in this release. */}
          <Badge variant="secondary" className="capitalize">
            {health.externalServices}
          </Badge>
        </Row>
        <Row label="Checked" testId="status-checked">
          <span className="text-sm tabular-nums">
            {formatDateTime(health.checkedAt)}
          </span>
        </Row>
      </dl>
    </StatusFrame>
  );
}

export function SystemStatusSkeleton() {
  return (
    <StatusFrame loading description="Checking the API…">
      <div aria-busy="true" className="flex flex-col gap-3">
        <div className="h-5 w-full animate-pulse rounded bg-muted" />
        <div className="h-5 w-full animate-pulse rounded bg-muted" />
        <div className="h-5 w-2/3 animate-pulse rounded bg-muted" />
      </div>
    </StatusFrame>
  );
}

function StatusFrame({
  description,
  loading = false,
  children,
}: {
  description: string;
  loading?: boolean;
  children: React.ReactNode;
}) {
  // While the status streams in, the placeholder and the real card can both be
  // in the document for a moment. Different ids keep the two apart for tests.
  return (
    <Card data-testid={loading ? "system-status-loading" : "system-status"}>
      <CardHeader>
        <CardTitle>System status</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">{children}</CardContent>
    </Card>
  );
}

/** One label and value pair, as a definition-list entry so assistive technology reads them together. */
function Row({
  label,
  testId,
  children,
}: {
  label: string;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd data-testid={testId}>{children}</dd>
    </div>
  );
}
