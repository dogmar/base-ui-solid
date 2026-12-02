---
name: solid-upstream-sync
description: 'Port upstream @base-ui/react changes into packages/solid. Use when syncing the Solid port with a new upstream release or commit range, re-porting a React component or fix to Solid, or porting a new React component into packages/solid.'
---

# Solid upstream sync

Ports changes from `packages/react` into `packages/solid`. The port mirrors the React package's
paths, names and JSDoc; `packages/solid/PORTING.md` holds the rules. Run commands from
`packages/solid`.

## 1. Scope the sync

- Find the upstream range: the last synced upstream commit or tag, and the new one.
- List the React files that changed: `git diff --name-only <from>..<to> -- packages/react/src`.
- Read `PORTING.md`, including "Known divergences from the upstream mirror": hunks touching those
  areas won't apply as is.

## 2. Find the `children` handling to review

Run `pnpm audit:react-children --range <from>..<to>`. For each component it lists:

- `wrap`: the Solid port should resolve `children` once with `children()` (PORTING.md rule 32a).
  With "inside provider", call `children()` inside that provider, not in the component body
  (rule 32b).
- `manual`: the React code walks the element tree (`isValidElement`, `Children.*`,
  `cloneElement`); port it by hand against resolved DOM nodes.

The audit is advisory. Check each listed Solid file while porting it.

## 3. Port

Apply each React change to the mirrored Solid file, following `PORTING.md`. Keep behavior code in
the same order with the same names, so later syncs apply by position.

## 4. Check

- `pnpm lint:children` must pass. Fix what it reports. For a false positive, add
  `// solid-port-ignore <rule> -- <reason>` on the line before the reported code (JSX:
  `{/* ... */}`), never an `eslint-disable`.
- `pnpm typescript`
- `pnpm test --run` and `pnpm test:ssr --run`
- `pnpm test:tools` if you changed `scripts/eslint/solidPortRules.mjs` or
  `scripts/auditReactChildren.mjs`.

If the upstream canary at the end of `src/utils/popups/portal/FloatingPortal.test.tsx` fails after
a Solid upgrade, follow its message: it lists the workaround to remove.

## 5. Record

- Add any new planned divergence to the table in `PORTING.md`.
- In the PR description, list the upstream range, the audit's findings and what each became.
