# Base UI Solid playground

A browsable gallery and performance experiments for the local `packages/solid/src` implementations. Vite uses the Solid plugin, aliases `@base-ui/solid` to that source directory, and hot reloads local component edits.

## Development

From the repository root:

```bash
pnpm i
pnpm -C playground/solid-vite-app dev
```

Open the URL printed by Vite. The index links to every public component family. Each component example is ported from its React hero demo in `docs/src/app/(docs)/react/components`, importing the original CSS Module so styling stays in sync. Solid examples use DOM attribute names, signals, tag-string render props, and reactive render callbacks.

Radio shares the Radio group example. DirectionProvider, CSPProvider, mergeProps, and useRender share an interactive utility page. The `types` export is compile-time only and has no runtime demo.

The interaction lab mounts its nested menu in the dialog popup via `Menu.Portal container`, keeping it within the modal accessibility boundary on the current Solid portal implementation. It adds controlled state, external state updates, a disabled button, and a menu inside a dialog. The component heroes supply uncontrolled inputs, forms, validation, submenus, tooltips, and other popup interactions. Try Tab/Shift+Tab, arrow keys, Enter/Space, and Escape, then check focus returns to the trigger. The form demo simulates validation locally; it does not send data to a server. The progress demo advances on demand for repeatable testing.

## Production and export

```bash
pnpm -C playground/solid-vite-app build
pnpm -C playground/solid-vite-app serve
```

`PLAYGROUND_BASE` configures the URL prefix and `PLAYGROUND_OUT_DIR` configures the output directory (relative to this app, or absolute). Use the same base when building and previewing:

```bash
PLAYGROUND_BASE=/solid-playground/ pnpm -C playground/solid-vite-app build
PLAYGROUND_BASE=/solid-playground/ pnpm -C playground/solid-vite-app serve
```

Gallery routes use hashes, for example `/solid-playground/#/components/dialog`, so direct links and refreshes work on static hosts without SPA rewrite rules. Assets respect the configured base. Unknown hashes display a not-found page with a link to the index.

`pnpm playground:solid:build:export` builds directly to `docs/export/solid-playground` with the `/solid-playground/` base. `pnpm docs:build` includes this step. To preview that export directly:

```bash
pnpm playground:solid:build:export
PLAYGROUND_BASE=/solid-playground/ PLAYGROUND_OUT_DIR=../../docs/export/solid-playground pnpm -C playground/solid-vite-app serve
```

## Verification

```bash
pnpm -C playground/solid-vite-app exec tsc -b
pnpm -C playground/solid-vite-app test
```

The Playwright suite builds and serves the production app under `/solid-playground/`, checks navigation and refreshes, and exercises representative pointer, keyboard, focus, and form interactions in Chromium. Install Chromium with `pnpm exec playwright install chromium` if needed.

## Performance experiments and omissions

The contained and detached trigger experiments retain the upstream 500 rows, 50 menu items, persisted component toggles, five warmup iterations, 10/20/50 measured iterations, and optional outlier filtering. Toggle mounts the examples; Run writes DOM-settle timings to the browser console. The harness flushes Solid updates and waits for a 32 ms mutation-free window. These are DOM-settle measurements, not component profiling, and should not be treated as directly comparable React commit timings.

The Radix comparison is omitted because `radix-ui` is a React implementation. React's `react-dom/profiling` build and React Performance Tracks are also omitted. Equivalent Solid profiling is tracked in [#21](https://github.com/dogmar/base-ui-solid/issues/21).

This gallery ports the component hero demos and the two applicable Vite playground experiments. The full React documentation demo collection and private Next.js experiments are not bundled. Framework-specific link examples use native anchors; the toolbar composes Solid render callbacks rather than React elements.

## Keeping the parallel implementations aligned

The React app remains unchanged in `../vite-app`. This app keeps its relative file layout: `src/index.tsx`, `Home.tsx`, `routes.tsx`, `index.css`, and `experiments/perf/` correspond directly to the React files. Compare those files when upstream changes land and port applicable changes to their Solid counterparts. Framework-neutral CSS and assets stay identical; hero demo CSS is imported from the React docs directly.

Solid-specific differences are rendering/reactivity, DOM attribute names, and render callbacks. Hash navigation supports static export refreshes. The gallery examples live in `src/demos`, with browser coverage in `test`. The benchmark uses Solid's synchronous flush rather than React's flushSync. React-only profiling and the Radix comparison remain available in the React app; their Solid omissions are listed above.
