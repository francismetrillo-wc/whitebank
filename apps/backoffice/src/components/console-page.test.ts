import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Spec: simulated-services, "Console simulation controls": while a failure
 * is armed, every page shown to a signed-in user carries a notice.
 *
 * The notice is part of each page, not of the layout (a layout is not drawn
 * again when the user moves between pages). So each page has to include it,
 * and this test is what stops a new page from leaving it out: every page
 * file under the console must serve its content inside ConsolePage.
 */
const CONSOLE = join(__dirname, "..", "app", "(console)");

function pageFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return pageFiles(path);
    return entry.name === "page.tsx" ? [path] : [];
  });
}

describe("every console page", () => {
  const pages = pageFiles(CONSOLE);

  it("is found: the start page, the applications pages and the simulation page", () => {
    expect(pages.length).toBeGreaterThanOrEqual(6);
  });

  it.each(pages.map((path) => [path.slice(CONSOLE.length + 1), path]))(
    "%s serves its content inside ConsolePage",
    (_name, path) => {
      const source = readFileSync(path, "utf8");
      const served = source.slice(source.indexOf("export default function"));

      expect(source).toContain(
        'import { ConsolePage } from "@/components/console-page";',
      );
      // The default export is a wrapper that returns ConsolePage and
      // nothing else, so no branch of the page can be served without it.
      expect(served).toMatch(
        /^export default function Page\([^)]*\) \{\s+return \(\s+<ConsolePage>\s+<\w+( \{\.\.\.props\})? \/>\s+<\/ConsolePage>\s+\);\s+\}\s*$/,
      );
    },
  );
});
