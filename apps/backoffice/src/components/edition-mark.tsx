import { Badge } from "@/components/ui/badge";
import { getSystemStatus } from "@/lib/api";
import { editionMark } from "@/lib/edition";

/**
 * Server component: says "Edition 2.0" in the header of an edition 2.0
 * system, and renders nothing in edition 1.0. The edition is the API's to
 * state; the console only repeats it.
 */
export async function EditionMark() {
  const mark = editionMark(await getSystemStatus());
  if (!mark) return null;
  return (
    <Badge
      data-testid="edition-mark"
      variant="secondary"
      title="This system adds the borrower's journey through simulated systems outside lending"
    >
      {mark}
    </Badge>
  );
}
