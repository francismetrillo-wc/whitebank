import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests for the console's own logic (formatting, validation schemas,
// server actions), run in Node. A test of a client component names its own
// environment at the top of the file: `// @vitest-environment jsdom`.
// Behaviour that matters is enforced and tested in apps/api.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
