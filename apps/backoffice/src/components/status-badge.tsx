import { Badge } from "@/components/ui/badge";
import { statusLabel } from "@/lib/applications";

const VARIANTS: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  DRAFT: "outline",
  SUBMITTED: "outline",
  AUTO_APPROVED: "default",
  REFERRED: "secondary",
  DECLINED: "destructive",
  RECOMMENDED: "secondary",
  ESCALATED: "secondary",
  APPROVED: "default",
  BOOKING_PENDING_CHECK: "secondary",
  BOOKING_FAILED: "destructive",
  BOOKED: "default",
};

/** An application's status, in words. */
export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      data-testid="application-status"
      variant={VARIANTS[status] ?? "secondary"}
    >
      {statusLabel(status)}
    </Badge>
  );
}
