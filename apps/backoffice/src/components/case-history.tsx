import { Badge } from "@/components/ui/badge";
import { describeHistoryEntry, type HistoryEntry } from "@/lib/applications";

/**
 * Everything that has happened to an application, oldest first: who, in
 * what role, what they did and when. An entry made by the system carries
 * the name "System" and no role. An entry that rests on a simulated service
 * is marked "Simulated". The API keeps the history; nothing here can change
 * it.
 */
export function CaseHistory({ entries }: { entries: HistoryEntry[] }) {
  return (
    <ol data-testid="case-history" className="flex flex-col gap-4">
      {entries.map((entry) => {
        const { who, role, summary, when, simulated } =
          describeHistoryEntry(entry);
        return (
          <li
            key={entry.sequence}
            data-testid="history-entry"
            className="flex flex-col gap-1 border-l-2 pl-4"
          >
            <p className="text-sm">{summary}</p>
            <p className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{who}</span>
              {role && (
                <>
                  {" · "}
                  {role}
                </>
              )}
              {" · "}
              <time dateTime={entry.occurredAt}>{when}</time>
              {simulated && (
                <Badge
                  variant="outline"
                  className="ml-1"
                  title="This entry rests on a simulated service"
                >
                  Simulated
                </Badge>
              )}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
