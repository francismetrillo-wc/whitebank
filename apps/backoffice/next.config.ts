import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Data is fetched fresh on every request by default. Nothing in this console
  // is cached unless a component opts in with "use cache": lending data must
  // never be stale.
  cacheComponents: true,
  partialPrefetching: true,

  // Self-contained server bundle for the container image (apps/backoffice/Dockerfile).
  output: "standalone",
  // pnpm keeps dependencies at the workspace root, two folders up.
  outputFileTracingRoot: path.join(__dirname, "../../"),

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
