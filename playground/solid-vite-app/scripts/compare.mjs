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
    output: { type: 'string', default: 'test-results/comparison' },
  },
});
const rounds = Number(values.rounds);
const iterations = Number(values.iterations);
const components = values.components.split(',');
const names = ['Dialog', 'Menu', 'Popover', 'PreviewCard', 'Tooltip'];
if (!Number.isInteger(rounds) || rounds < 1 || ![10, 20, 50].includes(iterations)) {
  throw new Error('Use a positive integer for --rounds and 10, 20, or 50 for --iterations.');
}
if (components.some((name) => !names.includes(name))) {
  throw new Error(`--components must contain comma-separated names from ${names.join(',')}.`);
}
const settings = Object.fromEntries(
  names.map((name) => [`render${name}`, components.includes(name)]),
);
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
  for (const experiment of ['contained-triggers', 'detached-triggers']) {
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
          const sampleReads = [];
          page.on('console', (message) => {
            if (message.type() !== 'log' || message.args().length !== 1) {
              return;
            }
            sampleReads.push(message.args()[0].jsonValue());
          });
          await page.goto(`http://127.0.0.1:${app.port}${app.prefix}${experiment}`);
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
          if (errors.length || samples?.length !== iterations) {
            throw new Error(
              `${app.name} ${experiment}: ${errors.join('; ') || 'Incomplete benchmark samples'}`,
            );
          }
          runs.push({ framework: app.name, experiment, round: round + 1, samples });
          console.log(
            `${app.name} ${experiment}, round ${round + 1}: ${mean(samples).toFixed(2)} ms`,
          );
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
    rounds,
    iterations,
    warmups: 5,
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
    '# React / Solid DOM-settle comparison',
    '',
    '| Experiment | React mean ± SD (ms) | Solid mean ± SD (ms) | Solid / React |',
    '| --- | ---: | ---: | ---: |',
  ];
  for (const experiment of ['contained-triggers', 'detached-triggers']) {
    const samples = apps.map((app) =>
      runs
        .filter((run) => run.framework === app.name && run.experiment === experiment)
        .flatMap((run) => run.samples),
    );
    const [react, solid] = samples.map(mean);
    lines.push(
      `| ${experiment} | ${react.toFixed(2)} ± ${deviation(samples[0]).toFixed(2)} | ${solid.toFixed(2)} ± ${deviation(samples[1]).toFixed(2)} | ${react ? `${(solid / react).toFixed(2)}×` : 'n/a'} |`,
    );
  }
  lines.push(
    '',
    `Settings: ${components.join(', ')}; ${rounds} rounds × ${iterations} samples, five warmups per run. No outlier filtering.`,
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

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
function deviation(values) {
  const average = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2)));
}
