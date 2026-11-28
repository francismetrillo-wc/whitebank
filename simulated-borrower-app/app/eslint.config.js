import js from "@eslint/js";
import globals from "globals";

export default [
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.node },
    },
    rules: {
      eqeqeq: "error",
      "no-var": "error",
      "prefer-const": "error",
    },
  },
  {
    // The page's own scripts run in a browser.
    files: ["src/**/*.js", "test/views.test.js"],
    languageOptions: { globals: { ...globals.browser } },
  },
];
