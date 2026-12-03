# Base UI Solid

This package ports `packages/react` to SolidJS 2. The root `AGENTS.md` is written for the React package; for code here, this file takes precedence where they differ.

## Porting rules

Read `PORTING.md` before changing `src/`. It holds the translation rules from React to Solid and the reason for each divergence. When a change alters behavior that a rule describes, update the rule in the same commit; `scripts/checkPortingReferences.mjs` fails on files and names it no longer finds.

## Checks

The root `pnpm test:*` scripts skip this package. Run these from `packages/solid`:

- `pnpm typescript`
- `pnpm exec vitest run <path>`: jsdom.
- `pnpm exec vitest run --config vitest.browser.config.mts <path>`: Chromium. Run it for changes to rendering, styles, positioning, focus or events; jsdom misses those.
- `pnpm exec vitest run --config vitest.ssr.config.mts`: server rendering and hydration.

Shared test suites are in `packages/solid/test`, exported from `#test-utils`.

`.githooks/pre-commit` formats, lints and typechecks staged Solid files and checks `PORTING.md` references. `pnpm install` turns it on.

## Performance

`playground/solid-vite-app` benchmarks this package against React. Its README covers `compare` (`--baseline <ref>` for before/after runs) and `profile` (CPU and allocation tables). Earlier results are in its `PERFORMANCE.md`.
