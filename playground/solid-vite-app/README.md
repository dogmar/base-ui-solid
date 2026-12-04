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

The Radix comparison is omitted because `radix-ui` is a React implementation. Each framework retains its own native profiling implementation; see below.

This gallery ports the component hero demos and the two applicable Vite playground experiments. The full React documentation demo collection and private Next.js experiments are not bundled. Framework-specific link examples use native anchors; the toolbar composes Solid render callbacks rather than React elements.

## Keeping the parallel implementations aligned

The React app remains unchanged in `../vite-app`. This app keeps its relative file layout: `src/index.tsx`, `Home.tsx`, `routes.tsx`, `index.css`, and `experiments/perf/` correspond directly to the React files. Compare those files when upstream changes land and port applicable changes to their Solid counterparts. Framework-neutral CSS and assets stay identical; hero demo CSS is imported from the React docs directly.

Solid-specific differences are rendering/reactivity, DOM attribute names, and render callbacks. Hash navigation supports static export refreshes. The gallery examples live in `src/demos`, with browser coverage in `test`. The benchmark uses Solid's synchronous flush rather than React's flushSync. React profiling and the Radix comparison remain available in the React app.

## Profiling

Mirror the React workflow with an opt-in production profiling build:

```bash
pnpm -C playground/solid-vite-app build:profile
pnpm -C playground/solid-vite-app serve
```

Open `/#/perf/contained-triggers` or `/#/perf/detached-triggers`, choose the component settings, then record in Chrome DevTools **Performance** while clicking Toggle, Run 10/20/50, or opening and closing a popup. Inspect the **Solid** track group: Propagation shows scheduler flushes, Effects and Memos show reactive work, and Interactions connects work to user input. Save the trace from DevTools to share it. Source maps are enabled, as in React. For reactive updates, mount with Toggle, then change a component checkbox or open a dialog; Run measures repeated initial mounts.

This uses Solid 2.0.4's `observe` runtime and `@solidjs/web/performance-tracks`, enabled through `SOLID_PROFILING=1` (or `true`). The Vite plugin is 3.0.1. The runtime adapter is explicitly initialized before app rendering because the plugin injects it only during development. Rich User Timing entries expose the tracks in Chrome and plain measures in other tools; browser support for the custom track display varies. Observe builds omit the full development checks; instrumentation still has overhead. Small reactive spans below the adapter's observe-build threshold (0.05 ms) may be omitted. These are reactive computation/effect timings, not React component commits.

For development profiling, use `SOLID_PROFILING=1 pnpm -C playground/solid-vite-app dev`. Normal dev and production builds disable the tracks. Production builds also omit the adapter and use the standard production runtime. Rebuild with `build` to return to that mode. `PLAYGROUND_BASE` and `PLAYGROUND_OUT_DIR` work with profiling exactly as with normal builds; use the same values when serving.

The React counterpart remains unchanged:

```bash
pnpm -C playground/vite-app build:profile
pnpm -C playground/vite-app serve
```

Record React Performance Tracks at `/perf/contained-triggers` or `/perf/detached-triggers`. Use framework tracks to diagnose work within each framework; use the following common DOM-settle metric for cross-framework comparisons.

### Profiling from the command line

`profile` records the mount benchmark (Run 10) in unminified production builds of both apps and prints compact tables, so a profile can be read without DevTools:

```bash
# CPU time inside the measured mounts, by innermost hook or part, and by function:
pnpm -C playground/solid-vite-app profile --components Popover
# The call tree under one function, three branching levels deep:
pnpm -C playground/solid-vite-app profile --framework solid --under useRenderElement --depth 3
# Allocations by hook or part, and by function:
pnpm -C playground/solid-vite-app profile --mode heap --components Popover
```

`--framework` is `react`, `solid` or `both` (default); `--experiment` is `contained-triggers` (default) or `detached-triggers`; `--components` takes the same values as `compare`, defaulting to `Dialog`; `--top` limits table rows. `--skip-build` reuses the last build, which must be from `profile` rather than `compare`, since `compare` minifies. `--save <directory>` also writes the raw `.cpuprofile` or `.heapprofile` for Chrome DevTools. `--baseline <ref>` works as in `compare`.

## Comparing React and Solid

From the repository root:

```bash
pnpm -C playground/solid-vite-app compare
# A smaller repeatable workload:
pnpm -C playground/solid-vite-app compare --components Dialog --rounds 2 --iterations 10
# The evidence configuration used in PERFORMANCE.md:
pnpm -C playground/solid-vite-app compare --rounds 6 --iterations 50
```

The command builds both sibling apps in normal production mode, launches isolated Chromium contexts at a fixed viewport, and exercises both original benchmark interfaces. It uses identical component toggles, 500 rows, five warmups per run, no outlier filtering, and 10/20/50 measured iterations. Framework order alternates between rounds (two by default). `--components` accepts comma-separated `Dialog,Menu,Popover,PreviewCard,Tooltip`, or `none` to render only the benchmark's rows; the default enables all. Ports 4180 and 4181 must be free. Install Chromium with `pnpm -C playground/solid-vite-app exec playwright install chromium` if needed.

`--scenario` picks what is measured:

- `mount` (default) runs each page's own Run 10/20/50 benchmark: repeated initial mounts.
- `unmount` mounts with the page's Toggle, then times the Toggle that unmounts, `--iterations` times after five warmups.
- `interaction` mounts once, then opens and closes the Dialog, Menu, and Popover of row 250 with dispatched pointer events and Escape, timing each separately. Tooltip and PreviewCard open on hover after a delay, so they are left out.
- `filter` opens the `filter-list` page instead: a filterable Menu and a filterable Select with `--items` unvirtualized items each (default 500). It times opening each popup, typing a query that hides 49 of every 50 items, clearing the query, and closing with Escape, and fails the run if an item count is off after a step. Each step waits three animation frames before the usual frame alignment: a step that creates or removes hundreds of items can leave frames running late, and a step that starts partway through a frame interval settles sooner. Before timing, on popups that have never opened, it also records the JS heap and DOM nodes retained per item, after a forced garbage collection and relative to the never-opened popup, twice: with every item shown, and while the query is applied. `--components` doesn't apply.

The `unmount` and `interaction` samples are timed in the page with the same DOM-settle metric. They start each action just after an animation frame, and CSS transitions and animations are disabled in both apps so the samples hold framework work rather than animation time. Popups position themselves and remove `data-starting-style` in animation frames, so interaction samples are frame-bound in both apps.

The console and `playground/solid-vite-app/test-results/comparison/comparison.md` show the mean, median, standard deviation, coefficient of variation, and per-round means of each framework, and the Solid/React ratios of the means and medians. `comparison.json` retains every sample, settings, browser, platform, and capture time. `--output <directory>` changes the report directory, relative to the command's working directory. These files are local artifacts; the committed results for issue #23 are in PERFORMANCE.md and `perf-results/`.

`--baseline <ref>` builds the Solid app from the `packages/solid` source of that commit, keeping the current benchmark harness, so a before/after comparison needs no change to the working tree: run once with `--baseline <ref>` and once without. The source is extracted to `packages/solid/.baseline/` for the build and removed afterwards; `comparison.json` records the commit as `solidSource`.

`--max-ratio` turns a run into a check: the command exits with an error when a Solid/React median ratio exceeds it. Pass one ratio for both experiments, or one per experiment, such as `--max-ratio contained-triggers=1.9,detached-triggers=2.6`. PERFORMANCE.md lists tolerances derived from repeated runs. This is a local or scheduled check, not a CI gate: wall-clock ratios vary with the machine and its load.

DOM-settle measures elapsed time from the mount request to the last observed mutation, excluding the final 32 ms quiet window. It includes framework work and browser scheduling; it does not measure paint completion, memory, or component commits. Identical UI workloads can use different internal algorithms. Repeat on the same idle machine/browser and examine variation before interpreting the ratio. Compare uninstrumented production builds; framework-specific profiling overhead differs. The command deliberately rebuilds both apps' `dist` directories and resets custom export paths for its own previews, leaving documentation exports alone.
