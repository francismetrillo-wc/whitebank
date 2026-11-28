// @ts-check
import eslint from '@eslint/js';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// The API serves every request on one thread. A synchronous key derivation
// holds that thread for the whole hash, so a burst of sign-in attempts would
// stall every other request.
const NO_SYNCHRONOUS_HASHING = ['node:crypto', 'crypto'].map((name) => ({
  name,
  importNames: ['scryptSync', 'pbkdf2Sync'],
  message:
    'Use the asynchronous form (see src/auth/password.ts): the synchronous one blocks every other request while it hashes.',
}));

export default tseslint.config(
  {
    ignores: ['eslint.config.mjs'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  eslintPluginPrettierRecommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      sourceType: 'commonjs',
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-unsafe-argument': 'warn',
      "prettier/prettier": ["error", { endOfLine: "auto" }],
      'no-restricted-imports': ['error', { paths: NO_SYNCHRONOUS_HASHING }],
    },
  },
  {
    // Lending code reaches an external service only through its port in
    // packages/contracts (ADR-003 R8). Only the simulators themselves, and
    // the root module that binds them, may import from src/simulators.
    files: ['src/**/*.ts'],
    ignores: ['src/simulators/**', 'src/app.module.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: NO_SYNCHRONOUS_HASHING,
          patterns: [
            {
              group: ['**/simulators', '**/simulators/**'],
              message:
                'Do not import a simulator. Ask for the port from @whitebank/contracts and let the container supply the adapter.',
            },
          ],
        },
      ],
    },
  },
);
