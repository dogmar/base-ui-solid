# @base-ui/solid

This package is a port of `packages/react` to SolidJS 2.0. Read [`PORTING.md`](./PORTING.md)
before changing anything here: its rules and its "Upstream syncs" checklist apply to every port,
re-port and upstream sync.

## Upstream syncs and ports

When porting a React component or fix, or syncing upstream changes into this package, follow the
`solid-upstream-sync` skill (`.agents/skills/solid-upstream-sync/SKILL.md`). In short:

1. List the React files whose `children` handling needs `children()` in Solid:
   `pnpm audit:react-children --range <old-upstream>..<new-upstream>` (or pass the files).
2. Port the changes following `PORTING.md`.
3. Run `pnpm lint:children` and fix what it reports. It must pass; CI runs it.
4. Run `pnpm typescript`, `pnpm test --run`, `pnpm test:ssr --run` and, if you changed the lint
   rules or the audit script, `pnpm test:tools`.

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
