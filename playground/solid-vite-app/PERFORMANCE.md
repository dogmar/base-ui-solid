# Solid port performance (issue #23)

Measurements of the Solid port in `packages/solid` against the unchanged React implementation, on the playground's contained and detached trigger benchmarks. The goal of issue #23 is for Solid to beat React on every configuration. **That goal is not met yet:** this round of work cuts the Solid mount time by 53% (contained) and 44% (detached) for all five components, and by 33–58% per component, and Solid opens popups faster than React, but initial mounts are still 1.6–2.8× slower than React. The remaining gap is described under [Remaining gap](#remaining-gap).

## Summary

Median DOM-settle time per mount of 500 rows, 6 alternating rounds × 50 measured iterations per framework. "Before" is the Solid source at `95a24e8e5`; "after" is two independent sessions on this branch. The React side is unchanged in all runs.

| Components  | Experiment | React (ms) | Solid before (ms) | Solid after (ms) | Solid / React before | Solid / React after (session 1, 2) |
| :---------- | :--------- | ---------: | ----------------: | ---------------: | -------------------: | ---------------------------------: |
| All five    | contained  |       68.4 |             229.8 |            108.4 |                3.36× |                       1.58×, 1.58× |
| All five    | detached   |       59.9 |             223.5 |            126.0 |                3.73× |                       2.10×, 2.12× |
| Dialog      | contained  |        8.9 |              25.9 |             14.1 |                2.89× |                       1.58×, 1.57× |
| Dialog      | detached   |        8.1 |              34.7 |             20.1 |                4.28× |                       2.50×, 2.52× |
| Menu        | contained  |       17.8 |              60.1 |             32.2 |                3.36× |                       1.81×, 1.80× |
| Menu        | detached   |       10.0 |              53.1 |             26.8 |                5.28× |                       2.68×, 2.66× |
| Popover     | contained  |        9.1 |              46.5 |             19.7 |                5.17× |                       2.16×, 2.14× |
| Popover     | detached   |        9.3 |              45.9 |             25.7 |                4.94× |                       2.76×, 2.72× |
| PreviewCard | contained  |        8.0 |              38.2 |             18.1 |                4.78× |                       2.26×, 2.22× |
| PreviewCard | detached   |        8.2 |              33.8 |             18.3 |                4.12× |                       2.23×, 2.20× |
| Tooltip     | contained  |        8.7 |              40.9 |             19.7 |                4.70× |                       2.26×, 2.26× |
| Tooltip     | detached   |       10.3 |              35.8 |             24.1 |                3.51× |                       2.34×, 2.36× |

Unmounting all five components (Toggle off), median: contained 2.53× → 1.23×, detached 1.84× → 1.49×.

Opening and closing a popup in row 250 (after the change only): Solid opens Dialog, Menu, and Popover faster than React (0.69–0.94×). Closing is 0.96–1.33×, slowest for Dialog. Both apps finish these interactions within one or two animation frames, so the samples are frame-quantized; see the tables below.

Ratios are stable: the two "after" sessions differ by at most 0.04× per configuration, and the ratios of per-round means stay within a few percent of each other apart from one outlier round (1.84× in session 1, contained, all five).

## Bottlenecks fixed

- **Props resolution in `useRenderElement`** (`2946a8f4f`). Every part resolved its props through a chain of merged views that `<Dynamic>` then copied again. A single lazy memo now builds the element's props (state attributes, merged entries, class, style, defaults) and the element is created and spread directly on the client. Event handlers get stable dispatchers, so a props update does not re-attach listeners. `fc7bb69b0` fixes a regression from this change: a `style` object whose getters changed did not update the element.
- **Interactions mounted while closed** (`6fd6fb56a`). Dialog, Popover, PreviewCard, and Tooltip roots always mounted their dismissal, focus, and pointer interactions. React only renders them while the popup is open, mounted, or handle-backed; the Solid roots now do the same.
- **Portals mounted while closed** (`6fd6fb56a`). Closed Menu, Popover, PreviewCard, and Tooltip portals mounted an empty container and its effects, about 2,000 per run of the full workload. They now render nothing while closed, as in React. `5351be0ae` adds a shared conformance test for this.

## Remaining gap

- **Detached triggers are built twice.** In the detached experiment the triggers render before their root, against the handle's fallback store. When the root attaches its store in the same pass, every Solid trigger rebuilds its store-bound scope, including the element. React re-renders the triggers instead. Keeping the element across a store switch requires every trigger hook to follow a changing store; a deferred attachment broke the React-ported test "accepts a request made after the root has mounted in the same commit".
- **Per-instance reactive work and allocation.** A closed contained Popover creates about 26 memos, 28 effects, and 6 signals; most memos come from `store.useState`. Creating a Solid memo or effect costs about 80–140 ns in V8, so node count explains only part of the gap. Solid allocates about 1.9× React's memory over a Popover run and spends 2.7× React's time in garbage collection. The allocations are spread out: Solid's `spread`/`assign` copy every prop of every element and allocate two strings per event-handler prop, and the runtime allocates a closure each time a computation returns an object. Removing the `store.useState` memos for plain keys made no measurable difference.
- **The benchmark template itself.** With every component disabled (`--components none`), the Solid page takes 3.3 ms against React's 1.4–1.5 ms (2.20–2.36×), with no Base UI code involved. That is about 2 ms of the 40–66 ms gap for all five components. Solid's compiled output for the rows creates a placeholder text node, an insert effect, and a condition memo for each of the five `{settings.renderX && ...}` slots per row; React creates nothing for a `false` child. This is a minimal reproduction of a cost outside Base UI: run `pnpm -C playground/solid-vite-app compare --components none`.

Not covered by this round: a controlled-update scenario, checks for memory, listeners or nodes retained after repeated mount/unmount, a per-phase breakdown (construction, propagation, events, DOM, cleanup) from Solid's Performance Tracks, "before" interaction runs, and an upstream Solid report for the costs above.

## Regression check

`compare --max-ratio` exits with an error when a Solid/React median ratio is above the given tolerance. These tolerances are for the mount scenario with all five components, derived from the two "after" sessions above (median ratios 1.58×/1.58× contained and 2.10×/2.12× detached), about 10% above the observed medians:

```bash
pnpm -C playground/solid-vite-app compare --rounds 6 --iterations 50 \
  --max-ratio contained-triggers=1.75,detached-triggers=2.35
```

This catches a regression of roughly a tenth of the Solid mount time. Ratios depend on the machine, so re-derive the tolerances on other hardware. It is meant for local or scheduled runs, not as a CI gate.

## Method

- `pnpm -C playground/solid-vite-app compare --scenario <mount|unmount|interaction> --components <set> --rounds 6 --iterations 50`, once for all five components and once per component. See the playground README for what each scenario measures.
- Normal production builds of both apps; Chromium 159.0.8154.6 on an Apple M3 Pro with 36 GB of memory, macOS arm64; React 19.3.1, Solid 2.0.4; five warmups per run; framework order alternates per round; no outlier filtering. Captured on 2026-12-02 local time (the JSON timestamps are UTC) on one otherwise idle machine. Before the runs, the full jsdom and SSR suites, the Chromium suites for the five popup components, and the playground smoke tests passed.
- The "before" runs reverse-applied the diff of `packages/solid/src` between `95a24e8e5` and this branch, so their metadata names this branch's commit as dirty.
- Raw samples, settings, and environment for every run are in `perf-results/2026-12-02/` (`before`, `after1`, `after2`). The rows-only baseline is `after1/mount-none.json`.

## All results

### interaction: Dialog

| Session | Experiment | Metric       | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :----------- | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | open Dialog  |             16.70 |             14.20 |                  0.85× |       4% |       7% | 0.86, 0.88, 0.88, 0.87, 0.88, 0.87 |
| after1  | contained  | close Dialog |             15.60 |             17.60 |                  1.13× |       5% |      29% | 1.10, 1.11, 1.05, 1.05, 1.05, 0.88 |
| after1  | detached   | open Dialog  |             16.10 |             11.80 |                  0.73× |       9% |      10% | 0.73, 0.73, 0.67, 0.74, 0.83, 0.73 |
| after1  | detached   | close Dialog |             16.00 |             20.90 |                  1.31× |      10% |       8% | 1.27, 1.28, 1.45, 1.27, 1.14, 1.30 |

### interaction: Dialog, Menu, Popover

| Session | Experiment | Metric        | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :------------ | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | open Dialog   |             17.50 |             14.30 |                  0.82× |       6% |       7% | 0.84, 0.83, 0.82, 0.83, 0.84, 0.84 |
| after1  | contained  | close Dialog  |             14.40 |             17.50 |                  1.22× |       8% |      21% | 1.22, 1.20, 1.22, 1.18, 1.02, 1.14 |
| after1  | contained  | open Menu     |             18.80 |             16.70 |                  0.89× |       6% |       5% | 0.89, 0.89, 0.89, 0.88, 0.92, 0.89 |
| after1  | contained  | close Menu    |             18.40 |             18.40 |                  1.00× |       4% |       5% | 1.00, 0.99, 1.00, 1.00, 1.00, 1.00 |
| after1  | contained  | open Popover  |             18.30 |             14.00 |                  0.77× |      10% |       7% | 0.77, 0.76, 0.77, 0.79, 0.76, 0.74 |
| after1  | contained  | close Popover |             18.80 |             18.20 |                  0.97× |       5% |       4% | 0.97, 0.96, 0.95, 0.97, 0.97, 0.97 |
| after1  | detached   | open Dialog   |             16.80 |             11.60 |                  0.69× |      10% |      14% | 0.71, 0.66, 0.76, 0.70, 0.75, 0.71 |
| after1  | detached   | close Dialog  |             15.70 |             20.90 |                  1.33× |      11% |      15% | 1.25, 1.34, 1.19, 1.31, 1.24, 1.40 |
| after1  | detached   | open Menu     |             19.60 |             17.90 |                  0.91× |       4% |       5% | 0.92, 0.91, 0.93, 0.92, 0.89, 0.96 |
| after1  | detached   | close Menu    |             18.60 |             21.90 |                  1.18× |       3% |       4% | 1.17, 1.13, 1.19, 1.18, 1.15, 1.21 |
| after1  | detached   | open Popover  |             17.40 |             12.80 |                  0.74× |       9% |      10% | 0.75, 0.72, 0.74, 0.76, 0.71, 0.78 |
| after1  | detached   | close Popover |             19.50 |             21.80 |                  1.12× |       5% |       5% | 1.14, 1.11, 1.11, 1.11, 1.11, 1.13 |

### interaction: Menu

| Session | Experiment | Metric     | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :--------- | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | open Menu  |             18.40 |             16.80 |                  0.91× |       4% |       6% | 0.91, 0.91, 0.93, 0.92, 0.96, 0.91 |
| after1  | contained  | close Menu |             18.60 |             18.50 |                  0.99× |       3% |       6% | 0.99, 0.99, 1.00, 1.00, 1.04, 0.99 |
| after1  | detached   | open Menu  |             19.20 |             18.00 |                  0.94× |       5% |       4% | 0.96, 0.96, 0.88, 0.97, 0.93, 0.93 |
| after1  | detached   | close Menu |             18.70 |             21.90 |                  1.17× |       4% |       3% | 1.19, 1.19, 1.11, 1.18, 1.15, 1.14 |

### interaction: Popover

| Session | Experiment | Metric        | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :------------ | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | open Popover  |             15.95 |             14.00 |                  0.88× |      10% |       9% | 0.86, 0.89, 0.86, 0.88, 0.84, 0.88 |
| after1  | contained  | close Popover |             18.90 |             18.20 |                  0.96× |       5% |       6% | 0.97, 0.96, 0.97, 0.96, 0.97, 0.96 |
| after1  | detached   | open Popover  |             15.00 |             13.15 |                  0.88× |      10% |       9% | 0.89, 0.91, 0.85, 0.90, 0.87, 0.89 |
| after1  | detached   | close Popover |             19.60 |             21.75 |                  1.11× |       6% |       4% | 1.13, 1.12, 1.13, 1.09, 1.13, 1.10 |

### mount: Dialog

| Session | Experiment | Metric | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :----- | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | mount  |              8.90 |             14.10 |                  1.58× |      13% |      13% | 1.60, 1.64, 1.66, 1.65, 1.66, 1.67 |
| after1  | detached   | mount  |              8.05 |             20.10 |                  2.50× |      12% |       9% | 2.33, 2.33, 2.32, 2.32, 2.37, 2.32 |
| after2  | contained  | mount  |              8.90 |             14.00 |                  1.57× |      13% |      13% | 1.65, 1.64, 1.66, 1.66, 1.65, 1.65 |
| after2  | detached   | mount  |              8.00 |             20.20 |                  2.52× |      12% |       9% | 2.31, 2.33, 2.32, 2.30, 2.31, 2.31 |
| before  | contained  | mount  |              8.95 |             25.85 |                  2.89× |      13% |       6% | 2.88, 2.87, 2.92, 2.94, 2.91, 2.89 |
| before  | detached   | mount  |              8.10 |             34.70 |                  4.28× |      12% |       5% | 4.22, 4.27, 4.24, 4.26, 4.22, 4.28 |

### mount: Dialog, Menu, Popover, PreviewCard, Tooltip

| Session | Experiment | Metric | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :----- | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | mount  |             68.45 |            108.40 |                  1.58× |       9% |      34% | 1.60, 1.56, 1.58, 1.84, 1.55, 1.58 |
| after1  | detached   | mount  |             59.90 |            126.00 |                  2.10× |       7% |       8% | 2.20, 2.14, 2.18, 2.28, 2.19, 2.19 |
| after2  | contained  | mount  |             67.20 |            105.90 |                  1.58× |       9% |      16% | 1.60, 1.58, 1.62, 1.54, 1.63, 1.60 |
| after2  | detached   | mount  |             58.80 |            124.65 |                  2.12× |       7% |       7% | 2.19, 2.20, 2.23, 2.22, 2.19, 2.17 |
| before  | contained  | mount  |             68.40 |            229.75 |                  3.36× |       9% |      13% | 3.43, 3.29, 3.40, 3.34, 3.34, 3.53 |
| before  | detached   | mount  |             59.85 |            223.50 |                  3.73× |       7% |       6% | 3.92, 3.81, 3.81, 3.96, 3.96, 3.86 |

### mount: Menu

| Session | Experiment | Metric | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :----- | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | mount  |             17.80 |             32.20 |                  1.81× |      11% |       8% | 1.85, 1.82, 1.82, 1.83, 1.83, 1.84 |
| after1  | detached   | mount  |             10.00 |             26.80 |                  2.68× |      11% |       7% | 2.48, 2.50, 2.52, 2.52, 2.53, 2.55 |
| after2  | contained  | mount  |             17.80 |             32.10 |                  1.80× |      12% |       8% | 1.82, 1.81, 1.82, 1.81, 1.83, 1.81 |
| after2  | detached   | mount  |              9.90 |             26.35 |                  2.66× |      11% |       7% | 2.52, 2.51, 2.53, 2.52, 2.54, 2.52 |
| before  | contained  | mount  |             17.90 |             60.10 |                  3.36× |      12% |      10% | 3.42, 3.42, 3.42, 3.41, 3.41, 3.42 |
| before  | detached   | mount  |             10.05 |             53.10 |                  5.28× |      10% |       2% | 5.08, 5.07, 5.14, 5.12, 5.08, 5.11 |

### mount: Popover

| Session | Experiment | Metric | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :----- | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | mount  |              9.10 |             19.70 |                  2.16× |      13% |      12% | 2.02, 2.02, 2.03, 2.03, 2.04, 2.03 |
| after1  | detached   | mount  |              9.30 |             25.70 |                  2.76× |      14% |      10% | 2.58, 2.63, 2.57, 2.61, 2.57, 2.58 |
| after2  | contained  | mount  |              9.20 |             19.65 |                  2.14× |      13% |      12% | 1.99, 2.04, 2.02, 2.02, 2.02, 2.02 |
| after2  | detached   | mount  |              9.40 |             25.60 |                  2.72× |      14% |      11% | 2.61, 2.55, 2.57, 2.57, 2.58, 2.58 |
| before  | contained  | mount  |              9.00 |             46.50 |                  5.17× |      12% |       5% | 4.83, 4.89, 4.91, 4.89, 4.86, 4.80 |
| before  | detached   | mount  |              9.30 |             45.90 |                  4.94× |      14% |       3% | 4.61, 4.57, 4.58, 4.52, 4.59, 4.62 |

### mount: PreviewCard

| Session | Experiment | Metric | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :----- | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | mount  |              8.00 |             18.10 |                  2.26× |      10% |      16% | 2.11, 2.13, 2.15, 2.16, 2.19, 2.17 |
| after1  | detached   | mount  |              8.20 |             18.25 |                  2.23× |       6% |       7% | 2.28, 2.27, 2.29, 2.27, 2.31, 2.25 |
| after2  | contained  | mount  |              8.10 |             18.00 |                  2.22× |      10% |      16% | 2.13, 2.13, 2.18, 2.14, 2.14, 2.13 |
| after2  | detached   | mount  |              8.30 |             18.30 |                  2.20× |       6% |       7% | 2.26, 2.28, 2.25, 2.29, 2.27, 2.24 |
| before  | contained  | mount  |              8.00 |             38.20 |                  4.78× |       9% |       5% | 4.64, 4.63, 4.67, 4.66, 4.68, 4.65 |
| before  | detached   | mount  |              8.20 |             33.80 |                  4.12× |       6% |       5% | 4.20, 4.13, 4.10, 4.13, 4.16, 4.21 |

### mount: Tooltip

| Session | Experiment | Metric | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :----- | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | mount  |              8.70 |             19.70 |                  2.26× |      14% |      12% | 2.06, 2.04, 2.10, 2.07, 2.06, 2.08 |
| after1  | detached   | mount  |             10.30 |             24.10 |                  2.34× |      15% |      12% | 2.16, 2.14, 2.17, 2.14, 2.14, 2.14 |
| after2  | contained  | mount  |              8.70 |             19.70 |                  2.26× |      14% |      12% | 2.07, 2.06, 2.10, 2.10, 2.08, 2.11 |
| after2  | detached   | mount  |             10.20 |             24.10 |                  2.36× |      15% |      12% | 2.16, 2.16, 2.14, 2.15, 2.18, 2.16 |
| before  | contained  | mount  |              8.70 |             40.90 |                  4.70× |      14% |       7% | 4.39, 4.43, 4.42, 4.45, 4.34, 4.41 |
| before  | detached   | mount  |             10.20 |             35.80 |                  3.51× |      15% |       2% | 3.27, 3.24, 3.23, 3.27, 3.26, 3.22 |

### mount: none

| Session | Experiment | Metric | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :----- | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | mount  |              1.40 |              3.30 |                  2.36× |      13% |      10% | 2.29, 2.30, 2.36, 2.33, 2.32, 2.25 |
| after1  | detached   | mount  |              1.50 |              3.30 |                  2.20× |      13% |      11% | 2.21, 2.34, 2.27, 2.13, 2.20, 2.14 |

### unmount: Dialog, Menu, Popover, PreviewCard, Tooltip

| Session | Experiment | Metric  | React median (ms) | Solid median (ms) | Solid / React (median) | React CV | Solid CV | Solid / React per round (means)    |
| :------ | :--------- | :------ | ----------------: | ----------------: | ---------------------: | -------: | -------: | :--------------------------------- |
| after1  | contained  | unmount |             19.90 |             24.50 |                  1.23× |      11% |      12% | 1.22, 1.24, 1.26, 1.23, 1.22, 1.25 |
| after1  | detached   | unmount |             11.85 |             17.50 |                  1.48× |       5% |       5% | 1.50, 1.49, 1.49, 1.49, 1.49, 1.49 |
| after2  | contained  | unmount |             19.90 |             24.30 |                  1.22× |      11% |      10% | 1.23, 1.22, 1.25, 1.23, 1.24, 1.22 |
| after2  | detached   | unmount |             11.70 |             17.40 |                  1.49× |       6% |       5% | 1.48, 1.50, 1.49, 1.50, 1.50, 1.51 |
| before  | contained  | unmount |             19.90 |             50.40 |                  2.53× |      12% |      20% | 2.62, 2.62, 2.64, 2.56, 2.70, 2.80 |
| before  | detached   | unmount |             11.90 |             21.95 |                  1.84× |       5% |       4% | 1.87, 1.87, 1.88, 1.89, 1.87, 1.87 |

## Filtering long lists (issue #7)

The fix for issue #7 keeps a filtered-out Menu or Select item alive outside the document, so the query matches its current text. Before the change, a hidden item was disposed and matched on the text it last rendered. These runs measure the cost on a filterable Menu and a filterable Select of 500 and 2,000 unvirtualized items: `compare --scenario filter --items <n> --rounds 4 --iterations 20`, with `--baseline master` (`8c798b2b1`) for "before". The query, `match`, hides 49 of every 50 items. See the playground README for what each step times.

### Timing

Median DOM-settle time in ms, 4 alternating rounds × 20 measured iterations per framework. The React column is from the "after" runs. Each ratio divides by the React median of its own run. Absolute times drift between sessions on this machine by up to 30%, for React too, so compare the ratios rather than the Solid columns.

| Items | Component | Step  | React | Solid before | Solid after | Solid / React before | Solid / React after |
| ----: | :-------- | :---- | ----: | -----------: | ----------: | -------------------: | ------------------: |
|   500 | Menu      | open  |  21.1 |         33.2 |        36.8 |                1.57× |               1.75× |
|   500 | Menu      | query |   8.1 |          8.2 |         6.6 |                1.02× |               0.81× |
|   500 | Menu      | clear |  16.2 |         22.3 |         3.7 |                1.30× |               0.22× |
|   500 | Menu      | close |  31.6 |         24.4 |        24.4 |                0.78× |               0.77× |
|   500 | Select    | open  |  19.1 |         18.6 |        18.2 |                0.98× |               0.95× |
|   500 | Select    | query |  10.9 |         12.4 |        10.8 |                1.14× |               0.99× |
|   500 | Select    | clear |  22.8 |         31.9 |        11.7 |                1.40× |               0.51× |
|   500 | Select    | close |  19.6 |         23.5 |        24.0 |                1.19× |               1.22× |
| 2,000 | Menu      | open  |  54.4 |         95.2 |       106.2 |                1.75× |               1.95× |
| 2,000 | Menu      | query |  25.2 |         30.9 |        29.4 |                1.22× |               1.17× |
| 2,000 | Menu      | clear |  62.1 |         66.0 |        13.3 |                1.06× |               0.21× |
| 2,000 | Menu      | close | 111.2 |         46.9 |        52.2 |                0.42× |               0.47× |
| 2,000 | Select    | open  |  30.8 |         44.2 |        52.0 |                1.43× |               1.69× |
| 2,000 | Select    | query |  33.2 |         36.8 |        40.5 |                1.11× |               1.22× |
| 2,000 | Select    | clear |  79.9 |         93.7 |        38.1 |                1.18× |               0.48× |
| 2,000 | Select    | close |  22.3 |         34.8 |        47.7 |                1.53× |               2.14× |

Clearing the query is 5–6× faster for Menu and about 2.5× faster for Select, because hidden items are reinserted instead of created again. With 500 items, typing the query is up to 20% faster, opening a Select and closing either popup are unchanged, and opening a Menu takes 4 ms longer.

With 2,000 items, opening and closing got slower:

- Opening a Menu takes 11 ms longer (1.75× → 1.95× React). A Menu creates every item on each open, and each item now creates more reactive nodes: the eager memo that keeps it alive, the attachment context's provider, and the attachment tracking. A CPU profile puts the extra time in garbage collection (about 5 ms), dependency links (about 3 ms) and the provider (about 1 ms).
- Opening a Select takes 8 ms longer (1.43× → 1.69×) and closing it 13 ms longer (1.53× → 2.14×). A closed Select keeps its items mounted, so these steps create nothing. Instead, each Select store write re-runs every item's selectors, about 6,700 recomputes per close at 200 items, and these recomputes are slower than before.
- Closing a Menu takes 5 ms longer (0.42× → 0.47×).

Profiling found one cause and fixed it. A composite list item's `index` also read whether the item was attached, and every per-item selector re-reads the index on each store write. That added about 8 ms of JS to each open and close of a 2,000-item Select. `index` now reads only its signal, and the runs above include the fix.

The rest of the Select gap is not explained. Measured with no query typed, alternating the two builds, a 2,000-item Select closes in about 35 ms before and 42 ms after; after typing and clearing a query, in 37 and 47 ms. Both builds make the same six store writes and the same number of recomputes per close. Restoring any one changed file to its master version, or building with `<Show>` rendering as master did, recovers at most 1.4 ms. The cost looks spread across the extra per-item nodes rather than tied to one path.

An earlier version of these results reported the 500-item Select close going from 12.8 to 23.7 ms. That was an artifact of the harness, fixed since. Each step started one animation frame after the previous one, and a close settles at the frame after it starts. Before the change, clearing the query created hundreds of items and left Chromium's frames running 4–16 ms late, so the close started partway through a frame interval and settled sooner. Each filter step now waits three frames before it starts.

### Retained memory

JS heap per item in bytes after a forced garbage collection, minus the never-opened popup's, first with every item shown, then while the query is applied. Medians of the four rounds; the rounds agree within a few bytes. The React columns are from the "after" runs.

| Items | Component | React shown | React filtered | Solid before shown | Solid before filtered | Solid after shown | Solid after filtered |
| ----: | :-------- | ----------: | -------------: | -----------------: | --------------------: | ----------------: | -------------------: |
|   500 | Menu      |      14,157 |          6,045 |             18,005 |                 5,369 |            18,608 |               18,658 |
|   500 | Select    |      12,635 |          5,944 |             21,491 |                 4,130 |            22,102 |               22,110 |
| 2,000 | Menu      |      12,314 |          3,992 |             16,168 |                 3,434 |            16,753 |               16,700 |
| 2,000 | Select    |      12,033 |          5,299 |             20,738 |                 3,321 |            21,398 |               21,413 |

With every item shown, the change adds about 0.6 KB per item, or 3–4%. A heap snapshot diff puts it on the extra reactive nodes listed under Timing and their dependency links. Rendering items with `<Show>` added another 1 KB per item, so they are rendered through a plain accessor instead.

While the query is applied, an item now keeps the memory it had while shown. Before the change, and in React, a filtered-out item was unmounted and the popup dropped to 3–6 KB per item. With 2,000 items, a filtered Select now holds about 43 MB, against 7 MB before. That is no more than the unfiltered list, which every open popup already holds, so peak memory rises only by the 3–4% above. A closed Select also keeps its items mounted, in React too, so a filtered Select holds what a closed one holds.

DOM nodes per item follow the heap: 2 for Menu and 3 for Select while shown, and the same while filtered after the change, against 0.1 before.

#### A closed Menu (issue #38)

A closed Solid Menu used to keep about 15 KB of heap per item, against 3–5 KB for React. That predated the change above. The Root's store kept the Positioner's positioning context after the popup unmounted, and the context's accessors kept the disposed Positioner's reactive graph alive. The persistent list navigation also kept the cancel function of a queued focus, whose scope held an item element. A detached element holds its listeners, so either path kept the whole popup and every item alive. The Positioner now takes its context back when it unmounts, and `enqueueFocus` drops its target once the frame runs or is cancelled.

JS heap per item in bytes, after a forced GC, minus the page before the Menu first opened. One run per build: the playground's `filter-list` page in a production build in Chromium, opened and closed with Escape. "Before" is master `276ec8aa0`.

| Items | State                           | React | Solid before | Solid after |
| ----: | :------------------------------ | ----: | -----------: | ----------: |
|   500 | Closed after one open and close | 3,261 |       15,181 |       2,165 |
|   500 | Closed after 7 cycles           | 4,774 |       16,542 |       3,403 |
| 2,000 | Closed after one open and close | 1,427 |            — |         595 |
| 2,000 | Closed after 7 cycles           | 1,809 |            — |         905 |

A closed Solid Menu now keeps no DOM nodes. React keeps about 2 per item.

### Method

Same machine, browser and build settings as the issue #23 runs above, captured on 2026-12-03 with the Solid source at `652c02327`. Raw samples, retained memory per round, and settings are in `perf-results/2026-12-03/` (`filter-before-<items>/comparison.json`, `filter-after-<items>/comparison.json`). Their `dirty` flag is set because each run rewrites the result files of the previous ones; the Solid source was committed. Before the runs, the Solid jsdom, Chromium and SSR suites for filtering, Menu, Select, Combobox and the composite list passed. The profiles and alternating-build timings are from throwaway scripts that run the same steps with the same frame alignment.
