import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Spec: openspec/specs/console-look, "The console of edition 2.0 has the
 * prototype's frame" (edition 1.0 shows nothing of the look) and "The look
 * is served by the console and draws on no other site".
 *
 * The stylesheet of edition 2.0 is loaded by both editions, since they are
 * one console. What keeps it off edition 1.0's pages is that every rule in
 * it is inside the one block scoped to data-look="prototype", which only
 * edition 2.0's frame and sign-in page carry. This test is what stops a
 * rule from being written outside that block.
 */
const read = (name: string) => readFileSync(join(__dirname, name), "utf8");
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** What is written at the top level of a stylesheet, before each `{`. */
function topLevelPreludes(css: string): string[] {
  const preludes: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of withoutComments(css)) {
    if (char === "{") {
      if (depth === 0) preludes.push(current.trim());
      depth += 1;
      current = "";
    } else if (char === "}") {
      depth -= 1;
      current = "";
    } else if (depth === 0) {
      current += char;
    }
  }
  return preludes;
}

describe("prototype-look.css", () => {
  const css = read("prototype-look.css");

  it("has one block at its top level, scoped to the look", () => {
    expect(topLevelPreludes(css)).toEqual(['[data-look="prototype"]']);
  });

  it("has nothing outside that block: no import, no font, no stray rule", () => {
    const bare = withoutComments(css).trim();
    expect(bare.startsWith('[data-look="prototype"] {')).toBe(true);
    expect(bare.endsWith("}")).toBe(true);
    expect(bare).not.toMatch(/@import|@font-face/);
  });

  it("closes every block it opens", () => {
    const bare = withoutComments(css);
    expect(bare.split("{").length).toBe(bare.split("}").length);
  });

  it("asks no other site for anything: every url is a picture written into the file", () => {
    const urls = withoutComments(css).match(/url\([^)]*\)/g) ?? [];
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url.startsWith('url("data:image/svg+xml,')).toBe(true);
    }
    // The one address inside those pictures is the SVG namespace, which no
    // browser fetches.
    const addresses = withoutComments(css).match(/https?:\/\/[^\s'")]+/g) ?? [];
    expect(new Set(addresses)).toEqual(new Set(["http://www.w3.org/2000/svg"]));
  });

  it("never reaches up to the document's root", () => {
    expect(withoutComments(css)).not.toMatch(/:root|:has\(|\bhtml\b|\bbody\b/);
  });
});

describe("globals.css", () => {
  const css = read("globals.css");

  it("imports the look, and type that is installed with the console", () => {
    const imports = withoutComments(css).match(/@import\s+"[^"]+"/g) ?? [];
    expect(imports).toContain('@import "./prototype-look.css"');
    expect(imports).toContain(
      '@import "@fontsource-variable/manrope/wght.css"',
    );
    expect(imports).toContain(
      '@import "@fontsource-variable/jetbrains-mono/wght.css"',
    );
    for (const one of imports) {
      expect(one).not.toMatch(/https?:|\/\//);
    }
  });
});
