import { Badge } from "@/components/ui/badge";
import { statusLabel } from "@/lib/applications";
import { statusTone } from "@/lib/console-look";

const VARIANTS: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  DRAFT: "outline",
  SUBMITTED: "outline",
  AUTO_APPROVED: "default",
  REFERRED: "secondary",
  STATEMENTS_REQUESTED: "secondary",
  DECLINED: "destructive",
  RECOMMENDED: "secondary",
  ESCALATED: "secondary",
  APPROVED: "default",
  BOOKING_PENDING_CHECK: "secondary",
  BOOKING_FAILED: "destructive",
  BOOKED: "default",
};

/**
 * An application's status, in words. The two data attributes draw nothing
 * here: edition 2.0's stylesheet reads them to give the words a tone.
 */
export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      data-testid="application-status"
      data-status={status}
      data-tone={statusTone(status)}
      variant={VARIANTS[status] ?? "secondary"}
    >
      {statusLabel(status)}
    </Badge>
  );
}
