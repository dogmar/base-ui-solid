/* eslint-disable no-console -- This CLI prints benchmark reports. */
/* eslint-disable no-await-in-loop -- Run benchmarks sequentially to avoid competing for CPU. */
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import {
  apps,
  buildApps,
  componentNames as names,
  openExperiment,
  solidRoot,
  startPreviews,
} from './apps.mjs';

const { values } = parseArgs({
  options: {
    rounds: { type: 'string', default: '2' },
    iterations: { type: 'string', default: '10' },
    components: { type: 'string', default: 'Dialog,Menu,Popover,PreviewCard,Tooltip' },
    scenario: { type: 'string', default: 'mount' },
    output: { type: 'string', default: 'test-results/comparison' },
    'max-ratio': { type: 'string' },
    baseline: { type: 'string' },
    items: { type: 'string', default: '500' },
  },
});
const rounds = Number(values.rounds);
const iterations = Number(values.iterations);
// `none` renders only the benchmark's rows: the baseline cost of each harness.
const components = values.components === 'none' ? [] : values.components.split(',');
const scenario = values.scenario;
const experiments =
  scenario === 'filter' ? ['filter-list'] : ['contained-triggers', 'detached-triggers'];
// The filter scenario's list length per Menu and Select.
const itemCount = Number(values.items);
// Every 50th item on the filter page contains this word, so the query hides 98% of the list.
const filterQuery = 'match';
const filtered = ['Menu', 'Select'];
// Popups that open on a click, which the interaction scenario can drive without hover delays.
const clickOpened = ['Dialog', 'Menu', 'Popover'];
// A ratio for every experiment (`1.5`), or one per experiment
// (`contained-triggers=1.5,detached-triggers=2`); unlisted experiments are not checked.
const maxRatios = parseMaxRatios(values['max-ratio']);
if (!Number.isInteger(rounds) || rounds < 1 || ![10, 20, 50].includes(iterations)) {
  throw new Error('Use a positive integer for --rounds and 10, 20, or 50 for --iterations.');
}
if (components.some((name) => !names.includes(name))) {
  throw new Error(
    `--components must be \`none\` or contain comma-separated names from ${names.join(',')}.`,
  );
}
if (!['mount', 'unmount', 'interaction', 'filter'].includes(scenario)) {
  throw new Error('--scenario must be mount, unmount, interaction, or filter.');
}
if (!Number.isInteger(itemCount) || itemCount < 50) {
  throw new Error('--items must be an integer of at least 50.');
}
if (scenario === 'interaction' && !components.some((name) => clickOpened.includes(name))) {
  throw new Error(`--scenario interaction needs at least one of ${clickOpened.join(',')}.`);
}

const warmups = 5;
// Always rebuild normal production bundles. Profiling overhead must not contaminate comparisons.
// `--baseline <ref>` builds the Solid app from that commit's `packages/solid` source while
// keeping the current harness, so a "before" run needs no changes to the working tree.
const baseline = buildApps({ baseline: values.baseline });

let servers = [];
let browser;
const runs = [];
const memoryRuns = [];
try {
  servers = await startPreviews();
  browser = await chromium.launch();
  for (const experiment of experiments) {
    for (let round = 0; round < rounds; round += 1) {
      // Reverse each round to reduce order bias, and isolate persisted state between runs.
      for (const app of round % 2 ? apps.toReversed() : apps) {
        const { page, errors } = await openExperiment(browser, app, experiment, components, {
          'base-ui:perf-filter-items': String(itemCount),
        });
        try {
          let metrics;
          if (scenario === 'mount') {
            metrics = { mount: await measureMounts(page) };
          } else if (scenario === 'filter') {
            // Memory first, on popups that have never opened: a Select keeps its items mounted
            // after it closes, which would otherwise count in the closed baseline.
            for (const name of filtered) {
              const memory = await measureFilterMemory(page, name);
              memoryRuns.push({
                framework: app.name,
                component: name,
                round: round + 1,
                ...memory,
              });
              console.log(
                `${app.name} ${name} retained per item, round ${round + 1}: shown ${memory.shown.heap} B heap, ${memory.shown.nodes} nodes; filtered ${memory.filtered.heap} B heap, ${memory.filtered.nodes} nodes`,
              );
            }
            metrics = await measureFilter(page);
          } else {
            metrics = await measureInPage(page, scenario);
          }
          if (errors.length) {
            throw new Error(`${app.name} ${experiment}: ${errors.join('; ')}`);
          }
          for (const [metric, samples] of Object.entries(metrics)) {
            if (samples.length !== iterations) {
              throw new Error(`${app.name} ${experiment} ${metric}: incomplete samples`);
            }
            runs.push({ framework: app.name, experiment, metric, round: round + 1, samples });
            console.log(
              `${app.name} ${experiment} ${metric}, round ${round + 1}: ${mean(samples).toFixed(2)} ms`,
            );
          }
        } finally {
          await page.context().close();
        }
      }
    }
  }
  const metadata = {
    date: new Date().toISOString(),
    commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: solidRoot, encoding: 'utf8' }).trim(),
    solidSource: baseline ? { baseline: values.baseline, commit: baseline.commit } : 'working tree',
    dirty: Boolean(
      execFileSync('git', ['status', '--porcelain'], { cwd: solidRoot, encoding: 'utf8' }).trim(),
    ),
    frameworks: {
      react: JSON.parse(
        await readFile(path.join(apps[0].root, 'node_modules/react/package.json'), 'utf8'),
      ).version,
      solid: JSON.parse(
        await readFile(path.join(solidRoot, 'node_modules/solid-js/package.json'), 'utf8'),
      ).version,
    },
    browser: browser.version(),
    platform: process.platform,
    arch: process.arch,
    node: process.version,
    scenario,
    rounds,
    iterations,
    warmups,
    components: scenario === 'filter' ? filtered : components,
    ...(scenario === 'filter' ? { items: itemCount, query: filterQuery } : {}),
    outlierFiltering: false,
    build: 'production (profiling disabled)',
    metric: 'DOM settle, ms; excludes the final 32 ms quiet window',
  };
  const output = path.resolve(values.output);
  await mkdir(output, { recursive: true });
  await writeFile(
    path.join(output, 'comparison.json'),
    `${JSON.stringify({ metadata, runs, ...(memoryRuns.length ? { memoryRuns } : {}) }, null, 2)}\n`,
  );
  const lines = [
    `# React / Solid DOM-settle comparison (${scenario})`,
    '',
    '| Experiment | Metric | Framework | Mean (ms) | Median (ms) | SD (ms) | CV | Round means (ms) |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: | --- |',
  ];
  const ratioLines = [
    '| Experiment | Metric | Solid / React (mean) | Solid / React (median) |',
    '| --- | --- | ---: | ---: |',
  ];
  const exceeded = [];
  for (const experiment of experiments) {
    const metrics = [
      ...new Set(runs.filter((run) => run.experiment === experiment).map((run) => run.metric)),
    ];
    for (const metric of metrics) {
      const [react, solid] = apps.map((app) => {
        const appRuns = runs.filter(
          (run) =>
            run.framework === app.name && run.experiment === experiment && run.metric === metric,
        );
        const samples = appRuns.flatMap((run) => run.samples);
        const average = mean(samples);
        const sd = deviation(samples);
        lines.push(
          `| ${experiment} | ${metric} | ${app.name} | ${average.toFixed(2)} | ${median(samples).toFixed(2)} | ${sd.toFixed(2)} | ${average ? `${((100 * sd) / average).toFixed(1)}%` : 'n/a'} | ${appRuns.map((run) => mean(run.samples).toFixed(2)).join(', ')} |`,
        );
        return { mean: average, median: median(samples) };
      });
      const medianRatio = solid.median / react.median;
      ratioLines.push(
        `| ${experiment} | ${metric} | ${(solid.mean / react.mean).toFixed(2)}× | ${medianRatio.toFixed(2)}× |`,
      );
      const maxRatio = maxRatios?.[experiment];
      if (maxRatio !== undefined && medianRatio > maxRatio) {
        exceeded.push(`${experiment} ${metric}: ${medianRatio.toFixed(2)}× > ${maxRatio}×`);
      }
    }
  }
  const memoryLines = memoryRuns.length
    ? [
        '',
        `Retained per item with every item shown, and while the query shows 1 in 50 (heap after GC, minus the never-opened popup's, over ${itemCount} items):`,
        '',
        '| Component | Framework | Shown heap (bytes) | Filtered heap (bytes) | Shown DOM nodes | Filtered DOM nodes |',
        '| --- | --- | ---: | ---: | ---: | ---: |',
        ...filtered.flatMap((name) =>
          apps.map((app) => {
            const entries = memoryRuns.filter(
              (entry) => entry.framework === app.name && entry.component === name,
            );
            const value = (state, field) => median(entries.map((entry) => entry[state][field]));
            return `| ${name} | ${app.name} | ${value('shown', 'heap').toFixed(0)} | ${value('filtered', 'heap').toFixed(0)} | ${value('shown', 'nodes').toFixed(1)} | ${value('filtered', 'nodes').toFixed(1)} |`;
          }),
        ),
      ]
    : [];
  lines.push(
    '',
    ...ratioLines,
    ...memoryLines,
    '',
    `Settings: ${scenario === 'filter' ? `filterable ${filtered.join(' and ')} with ${itemCount} items each, query "${filterQuery}"` : components.join(', ') || 'none (rows only)'}; ${rounds} rounds × ${iterations} samples, ${warmups} warmups per run. No outlier filtering.`,
    '',
    'Lower is faster for this workload. These are DOM-settle measurements, not React commit or Solid reactive-scope timings. Browser scheduling, hardware, and framework implementation differences affect results; repeat runs before drawing conclusions.',
    '',
    `Browser: ${metadata.browser}; platform: ${metadata.platform}/${metadata.arch}; captured ${metadata.date}.`,
    'Raw samples and full settings: comparison.json.',
    '',
  );
  await writeFile(path.join(output, 'comparison.md'), lines.join('\n'));
  console.log(lines.join('\n'));
  console.log(`Reports: ${output}`);
  if (exceeded.length) {
    console.error(`Solid / React median ratio above --max-ratio: ${exceeded.join('; ')}`);
    process.exitCode = 1;
  }
} finally {
  await browser?.close();
  await Promise.all(
    servers.map(
      (server) =>
        new Promise((resolve, reject) => {
          server.httpServer.close((error) => (error ? reject(error) : resolve()));
        }),
    ),
  );
}

/** Runs the page's own mount benchmark and returns its measured samples. */
async function measureMounts(page) {
  const sampleReads = [];
  page.on('console', (message) => {
    if (message.type() !== 'log' || message.args().length !== 1) {
      return;
    }
    sampleReads.push(message.args()[0].jsonValue());
  });
  // Preserve every measured sample; both harnesses still perform five warmups.
  await page.getByLabel('Remove outliers').uncheck();
  const finished = page.waitForEvent('console', {
    predicate: (message) => message.text().startsWith('Std Dev:'),
    timeout: 180_000,
  });
  await page.getByRole('button', { name: `Run ${iterations}`, exact: true }).click();
  await finished;
  await page.waitForFunction(
    () =>
      !Array.from(document.querySelectorAll('button')).find(
        (button) => button.textContent === 'Run 10',
      )?.disabled,
  );
  const samples = (await Promise.all(sampleReads)).find(
    (value) => Array.isArray(value) && value.every((item) => typeof item === 'number'),
  );
  return samples ?? [];
}

/**
 * Measures unmounts (the page's Toggle) or popup open/close interactions with the same DOM-settle
 * metric as the mount benchmark, timed in the page from the dispatched event. CSS transitions and
 * animations are disabled in both apps so the samples hold framework work, not animation time.
 * Popups position themselves and remove `data-starting-style` in animation frames, so these samples
 * are frame-bound in both apps.
 */
async function measureInPage(page, kind) {
  await page.addStyleTag({
    content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
  });
  return page.evaluate(
    async ({ kind: scenarioKind, iterations: count, warmups: warmupCount, popups }) => {
      const quietWindow = 32;
      const toggle = Array.from(document.querySelectorAll('button')).find(
        (button) => button.textContent === 'Toggle',
      );

      // Starts each action just after a frame, so every sample has the same distance to the next
      // frame: settle times are frame-bound, and back-to-back samples would otherwise lock each
      // app to its own frame phase.
      async function settle(action) {
        await new Promise((resolve) => {
          requestAnimationFrame(() => setTimeout(resolve, 0));
        });
        return new Promise((resolve) => {
          const start = performance.now();
          let last = start;
          let timer;
          const observer = new MutationObserver(() => {
            last = performance.now();
            clearTimeout(timer);
            timer = setTimeout(finish, quietWindow);
          });
          function finish() {
            observer.disconnect();
            resolve(Math.round((last - start) * 10) / 10);
          }
          observer.observe(document.body, {
            attributes: true,
            childList: true,
            characterData: true,
            subtree: true,
          });
          timer = setTimeout(finish, quietWindow);
          action();
        });
      }

      function press(element) {
        const init = { bubbles: true, cancelable: true, composed: true, button: 0 };
        element.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerType: 'mouse' }));
        element.dispatchEvent(new MouseEvent('mousedown', init));
        element.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerType: 'mouse' }));
        element.dispatchEvent(new MouseEvent('mouseup', init));
        element.dispatchEvent(new MouseEvent('click', init));
      }

      function escape() {
        const target = document.activeElement ?? document.body;
        target.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
      }

      const results = {};
      const record = (metric, index, value) => {
        if (index >= warmupCount) {
          (results[metric] ??= []).push(value);
        }
      };

      if (scenarioKind === 'unmount') {
        for (let i = 0; i < count + warmupCount; i += 1) {
          await settle(() => toggle.click());
          record('unmount', i, await settle(() => toggle.click()));
        }
        return results;
      }

      await settle(() => toggle.click());
      for (const name of popups) {
        // A trigger in the middle of the list, so neither end of the rows is favored.
        const trigger = Array.from(document.querySelectorAll('[data-id="250"]')).find(
          (element) => element.textContent?.trim() === name,
        );
        if (!trigger) {
          throw new Error(`No ${name} trigger with data-id 250.`);
        }
        for (let i = 0; i < count + warmupCount; i += 1) {
          record(`open ${name}`, i, await settle(() => press(trigger)));
          record(`close ${name}`, i, await settle(escape));
        }
      }
      return results;
    },
    {
      kind,
      iterations,
      warmups,
      popups: clickOpened.filter((name) => components.includes(name)),
    },
  );
}

/**
 * Times a filterable Menu and Select on the filter page: opening the popup, typing a query that
 * hides 98% of the items, clearing it, and closing with Escape. Timed in the page with the same
 * DOM-settle metric as `measureInPage`, after three idle frames and the same frame alignment.
 * Each step checks the number of rendered items, so a broken step fails the run instead of timing
 * nothing.
 */
async function measureFilter(page) {
  await page.addStyleTag({
    content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
  });
  return page.evaluate(
    async ({ iterations: count, warmups: warmupCount, components: names, items, query }) => {
      const quietWindow = 32;
      const settleFrames = 3;

      // A step that creates or removes many items can leave frames running late, so the next step
      // would start partway through a frame interval and settle at the next frame sooner. Waiting
      // a few frames first lets the schedule recover, so every step starts at the same phase.
      async function settle(action) {
        for (let frame = 0; frame < settleFrames; frame += 1) {
          await new Promise((resolve) => {
            requestAnimationFrame(resolve);
          });
        }
        await new Promise((resolve) => {
          requestAnimationFrame(() => setTimeout(resolve, 0));
        });
        return new Promise((resolve) => {
          const start = performance.now();
          let last = start;
          let timer;
          const observer = new MutationObserver(() => {
            last = performance.now();
            clearTimeout(timer);
            timer = setTimeout(finish, quietWindow);
          });
          function finish() {
            observer.disconnect();
            resolve(Math.round((last - start) * 10) / 10);
          }
          observer.observe(document.body, {
            attributes: true,
            childList: true,
            characterData: true,
            subtree: true,
          });
          timer = setTimeout(finish, quietWindow);
          action();
        });
      }

      function press(element) {
        const init = { bubbles: true, cancelable: true, composed: true, button: 0 };
        element.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerType: 'mouse' }));
        element.dispatchEvent(new MouseEvent('mousedown', init));
        element.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerType: 'mouse' }));
        element.dispatchEvent(new MouseEvent('mouseup', init));
        element.dispatchEvent(new MouseEvent('click', init));
      }

      // The native setter, so React's controlled input sees the change as user input.
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      function type(input, value) {
        setValue.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }

      function escape() {
        const target = document.activeElement ?? document.body;
        target.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
      }

      function expectItems(name, role, expected, step) {
        const actual = document.querySelectorAll(`[role="${role}"]`).length;
        if (actual !== expected) {
          throw new Error(`${name} ${step}: expected ${expected} items, found ${actual}.`);
        }
      }

      const results = {};
      const record = (metric, index, value) => {
        if (index >= warmupCount) {
          (results[metric] ??= []).push(value);
        }
      };

      for (const name of names) {
        const key = name.toLowerCase();
        const role = name === 'Menu' ? 'menuitem' : 'option';
        const trigger = document.querySelector(`[data-testid="${key}-trigger"]`);
        for (let i = 0; i < count + warmupCount; i += 1) {
          record(`${name} open`, i, await settle(() => press(trigger)));
          expectItems(name, role, items, 'open');
          const input = document.querySelector(`[data-testid="${key}-input"]`);
          record(`${name} query`, i, await settle(() => type(input, query)));
          expectItems(name, role, items / 50, 'query');
          record(`${name} clear`, i, await settle(() => type(input, '')));
          expectItems(name, role, items, 'clear');
          record(`${name} close`, i, await settle(escape));
          // A Select keeps its items mounted after closing, for typeahead on the trigger.
          if (trigger.getAttribute('aria-expanded') !== 'false') {
            throw new Error(`${name} close: the popup is still open.`);
          }
        }
      }
      return results;
    },
    { iterations, warmups, components: filtered, items: itemCount, query: filterQuery },
  );
}

/**
 * Measures what a filterable popup retains per item, first with every item shown, then while the
 * query hides most of them: the JS heap and the DOM node count after a forced GC, minus the
 * never-opened popup's. A Solid item hidden by the query stays alive outside the document, so it
 * counts in both samples; an unmounted one counts only while shown.
 */
async function measureFilterMemory(page, name) {
  const session = await page.context().newCDPSession(page);
  const sample = async () => {
    await session.send('HeapProfiler.collectGarbage');
    const { usedSize } = await session.send('Runtime.getHeapUsage');
    const { nodes } = await session.send('Memory.getDOMCounters');
    return { heap: usedSize, nodes };
  };
  const key = name.toLowerCase();
  const closed = await sample();
  await page.evaluate(
    async ({ testId }) => {
      const trigger = document.querySelector(`[data-testid="${testId}-trigger"]`);
      const init = { bubbles: true, cancelable: true, composed: true, button: 0 };
      trigger.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerType: 'mouse' }));
      trigger.dispatchEvent(new MouseEvent('mousedown', init));
      trigger.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerType: 'mouse' }));
      trigger.dispatchEvent(new MouseEvent('mouseup', init));
      trigger.dispatchEvent(new MouseEvent('click', init));
      await new Promise((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, 100));
      });
    },
    { testId: key },
  );
  const shown = await sample();
  await page.evaluate(
    async ({ testId, query }) => {
      const input = document.querySelector(`[data-testid="${testId}-input"]`);
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setValue.call(input, query);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, 100));
      });
    },
    { testId: key, query: filterQuery },
  );
  const filtered = await sample();
  await page.evaluate(async () => {
    const target = document.activeElement ?? document.body;
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    await new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve, 100));
    });
  });
  await session.detach();
  const perItem = (state) => ({
    heap: Math.round((state.heap - closed.heap) / itemCount),
    nodes: Math.round(((state.nodes - closed.nodes) / itemCount) * 10) / 10,
  });
  return { shown: perItem(shown), filtered: perItem(filtered) };
}

function parseMaxRatios(value) {
  if (value === undefined) {
    return undefined;
  }
  const entries = value.includes('=')
    ? value.split(',').map((entry) => entry.split('='))
    : experiments.map((experiment) => [experiment, value]);
  const ratios = {};
  for (const [experiment, ratio] of entries) {
    if (!experiments.includes(experiment) || !(Number(ratio) > 0)) {
      throw new Error(
        '--max-ratio must be a positive number, such as 1.5, or per-experiment ratios, such as ' +
          'contained-triggers=1.5,detached-triggers=2.',
      );
    }
    ratios[experiment] = Number(ratio);
  }
  return ratios;
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function deviation(values) {
  const average = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2)));
}
