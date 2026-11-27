import { Badge } from "@/components/ui/badge";
import { statusLabel } from "@/lib/applications";

/** An application's status, in words. */
export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      data-testid="application-status"
      variant={status === "DRAFT" ? "outline" : "secondary"}
    >
      {statusLabel(status)}
    </Badge>
  );
}
