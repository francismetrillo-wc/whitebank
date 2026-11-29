/**
 * Said above a table on a narrow screen. A table wider than a phone
 * scrolls sideways inside its own box, so that the page itself never does,
 * and nothing on the screen says there is more to the right: a column can
 * be out of sight without anyone knowing. On a wider screen the whole
 * table shows, and this is not drawn.
 */
export function ScrollHint() {
  return (
    <p
      data-testid="scroll-hint"
      className="text-xs text-muted-foreground sm:hidden"
    >
      Scroll sideways to see every column.
    </p>
  );
}
