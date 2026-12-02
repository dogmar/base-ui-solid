/**
 * Lint config for the Solid port's `children` rules only (`pnpm lint:children`). Kept separate
 * from the repository's root ESLint config, which this package does not pass, so these rules can
 * gate CI on their own. See `scripts/eslint/solidPortRules.mjs` for the rules and the
 * `solid-port-ignore` escape hatch.
 */
import tsParser from '@typescript-eslint/parser';
import solidPort from './scripts/eslint/solidPortRules.mjs';

export default [
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/**/*.ssr.test.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'solid-port': solidPort },
    rules: {
      'solid-port/resolve-children': 'error',
      'solid-port/no-thunk-children': 'error',
      'solid-port/portal-children': 'error',
      'solid-port/valid-ignore': 'error',
    },
  },
];
