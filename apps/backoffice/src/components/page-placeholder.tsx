/** Shown where a page will be, while what it needs is being read. */
export function PagePlaceholder() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <div className="h-16 w-full animate-pulse rounded bg-muted" />
      <div className="h-40 w-full animate-pulse rounded bg-muted" />
    </div>
  );
}
