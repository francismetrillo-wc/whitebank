import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests for the console's own logic (formatting, validation schemas).
// Behaviour that matters is enforced and tested in apps/api.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
