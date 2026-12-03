/* eslint-disable no-console -- This CLI prints benchmark reports. */
/* eslint-disable no-await-in-loop -- Run benchmarks sequentially to avoid competing for CPU. */
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const { values } = parseArgs({
  options: {
    rounds: { type: 'string', default: '2' },
    iterations: { type: 'string', default: '10' },
    components: { type: 'string', default: 'Dialog,Menu,Popover,PreviewCard,Tooltip' },
    scenario: { type: 'string', default: 'mount' },
    output: { type: 'string', default: 'test-results/comparison' },
    'max-ratio': { type: 'string' },
  },
});
const rounds = Number(values.rounds);
const iterations = Number(values.iterations);
// `none` renders only the benchmark's rows: the baseline cost of each harness.
const components = values.components === 'none' ? [] : values.components.split(',');
const scenario = values.scenario;
const names = ['Dialog', 'Menu', 'Popover', 'PreviewCard', 'Tooltip'];
const experiments = ['contained-triggers', 'detached-triggers'];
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
if (!['mount', 'unmount', 'interaction'].includes(scenario)) {
  throw new Error('--scenario must be mount, unmount, or interaction.');
}
if (scenario === 'interaction' && !components.some((name) => clickOpened.includes(name))) {
  throw new Error(`--scenario interaction needs at least one of ${clickOpened.join(',')}.`);
}

const settings = Object.fromEntries(
  names.map((name) => [`render${name}`, components.includes(name)]),
);
const warmups = 5;
const solidRoot = path.resolve(import.meta.dirname, '..');
const apps = [
  { name: 'React', root: path.resolve(solidRoot, '../vite-app'), port: 4180, prefix: '/perf/' },
  { name: 'Solid', root: solidRoot, port: 4181, prefix: '/#/perf/' },
];
// Always rebuild normal production bundles. Profiling overhead must not contaminate comparisons.
for (const app of apps) {
  execFileSync('pnpm', ['build'], {
    cwd: app.root,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      REACT_PROFILING: '0',
      SOLID_PROFILING: '0',
      PLAYGROUND_BASE: '/',
      PLAYGROUND_OUT_DIR: 'dist',
    },
  });
}

const servers = [];
let browser;
const runs = [];
try {
  // Vite's preview config must match the build, even if callers exported custom paths.
  // eslint-disable-next-line mui/consistent-production-guard -- Configure the CLI preview process, not a bundled runtime guard.
  process.env.NODE_ENV = 'production';
  process.env.PLAYGROUND_BASE = '/';
  process.env.PLAYGROUND_OUT_DIR = 'dist';
  process.env.REACT_PROFILING = '0';
  process.env.SOLID_PROFILING = '0';
  for (const app of apps) {
    servers.push(
      await preview({
        root: app.root,
        preview: { port: app.port, strictPort: true, host: '127.0.0.1' },
      }),
    );
  }
  browser = await chromium.launch();
  for (const experiment of experiments) {
    for (let round = 0; round < rounds; round += 1) {
      // Reverse each round to reduce order bias, and isolate persisted state between runs.
      for (const app of round % 2 ? apps.toReversed() : apps) {
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        try {
          await context.addInitScript((value) => {
            localStorage.setItem('base-ui:perf-settings', JSON.stringify(value));
          }, settings);
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', (error) => errors.push(error.message));
          await page.goto(`http://127.0.0.1:${app.port}${app.prefix}${experiment}`);
          const metrics =
            scenario === 'mount'
              ? { mount: await measureMounts(page) }
              : await measureInPage(page, scenario);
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
          await context.close();
        }
      }
    }
  }
  const metadata = {
    date: new Date().toISOString(),
    commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: solidRoot, encoding: 'utf8' }).trim(),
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
    settings,
    outlierFiltering: false,
    build: 'production (profiling disabled)',
    metric: 'DOM settle, ms; excludes the final 32 ms quiet window',
  };
  const output = path.resolve(values.output);
  await mkdir(output, { recursive: true });
  await writeFile(
    path.join(output, 'comparison.json'),
    `${JSON.stringify({ metadata, runs }, null, 2)}\n`,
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
  lines.push(
    '',
    ...ratioLines,
    '',
    `Settings: ${components.join(', ') || 'none (rows only)'}; ${rounds} rounds × ${iterations} samples, ${warmups} warmups per run. No outlier filtering.`,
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
