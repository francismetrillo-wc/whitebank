/**
 * One sentence about what just happened, at the top of a page. Drawn on the
 * server, so it is in the page whether or not a script runs in the browser.
 */
export function Notice({
  testId,
  tone = "good",
  children,
}: {
  testId: string;
  tone?: "good" | "bad";
  children: React.ReactNode;
}) {
  return (
    <p
      role={tone === "bad" ? "alert" : "status"}
      data-testid={testId}
      data-tone={tone}
      className={
        tone === "bad"
          ? "rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          : "rounded-md border border-primary/30 bg-primary/5 p-3 text-sm"
      }
    >
      {children}
    </p>
  );
}
