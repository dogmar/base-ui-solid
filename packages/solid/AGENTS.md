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

## Upstream syncs and ports

When porting a React component or fix, or syncing upstream changes into this package, follow the
`solid-upstream-sync` skill (`.agents/skills/solid-upstream-sync/SKILL.md`). In short:

1. List the React files whose `children` handling needs `children()` in Solid:
   `pnpm audit:react-children --range <old-upstream>..<new-upstream>` (or pass the files).
2. Port the changes following `PORTING.md`.
3. Run `pnpm lint:children` and fix what it reports. It must pass; CI runs it.
4. Run the checks above and, if you changed the lint rules or the audit script,
   `pnpm test:tools`.

## The `children` lint rules and their escape hatch

`pnpm lint:children` runs the `solid-port/*` rules from `scripts/eslint/solidPortRules.mjs`. When a
report is a false positive, don't restructure working code to silence it. Put a directive on the
line before the reported code, with the reason:

```ts
// solid-port-ignore resolve-children -- the reads are in branches that never both run
```

In JSX, use `{/* solid-port-ignore <rule> -- <reason> */}`. The reason is required, a directive
that stops suppressing anything is reported as unused, and `eslint-disable` comments for these
rules are rejected.

## Upstream bugs we work around

`src/utils/popups/portal/FloatingPortal.test.tsx` ends with a canary that reproduces a bug in
Solid's `Portal`. When a Solid upgrade fixes the bug, the canary fails with instructions for
removing the workaround. Follow them rather than updating the canary.
