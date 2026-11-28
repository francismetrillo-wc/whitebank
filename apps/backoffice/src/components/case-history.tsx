import { describeHistoryEntry, type HistoryEntry } from "@/lib/applications";

/**
 * Everything that has happened to an application, oldest first: who, in
 * what role, what they did and when. The API keeps it; nothing here can
 * change it.
 */
export function CaseHistory({ entries }: { entries: HistoryEntry[] }) {
  return (
    <ol data-testid="case-history" className="flex flex-col gap-4">
      {entries.map((entry) => {
        const { who, role, summary, when } = describeHistoryEntry(entry);
        return (
          <li
            key={entry.sequence}
            data-testid="history-entry"
            className="flex flex-col gap-1 border-l-2 pl-4"
          >
            <p className="text-sm">{summary}</p>
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{who}</span>
              {" · "}
              {role}
              {" · "}
              <time dateTime={entry.occurredAt}>{when}</time>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
