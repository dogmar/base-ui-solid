// Builds and serves the React and Solid playgrounds for `compare.mjs` and `profile.mjs`.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';
import { preview } from 'vite';

export const componentNames = ['Dialog', 'Menu', 'Popover', 'PreviewCard', 'Tooltip'];
export const solidRoot = path.resolve(import.meta.dirname, '..');
export const repoRoot = path.resolve(solidRoot, '../..');
export const apps = [
  { name: 'React', root: path.resolve(solidRoot, '../vite-app'), port: 4180, prefix: '/perf/' },
  { name: 'Solid', root: solidRoot, port: 4181, prefix: '/#/perf/' },
];

const productionEnv = {
  NODE_ENV: 'production',
  REACT_PROFILING: '0',
  SOLID_PROFILING: '0',
  PLAYGROUND_BASE: '/',
  PLAYGROUND_OUT_DIR: 'dist',
};

/**
 * Rebuilds both apps' `dist` as production bundles without framework profiling.
 * @param {object} [options]
 * @param {boolean} [options.minify] `false` keeps function names readable in CPU and heap profiles.
 * @param {string} [options.baseline] A git ref whose `packages/solid` source the Solid app is built from.
 * @returns {{ commit: string } | undefined} The baseline commit, when one was built.
 */
export function buildApps({ minify = true, baseline } = {}) {
  const extracted = baseline ? extractBaseline(baseline) : undefined;
  try {
    for (const app of apps) {
      execFileSync('pnpm', minify ? ['build'] : ['exec', 'vite', 'build', '--minify', 'false'], {
        cwd: app.root,
        stdio: 'inherit',
        env: {
          ...process.env,
          ...productionEnv,
          ...(extracted && app.name === 'Solid' ? { BASE_UI_SOLID_SRC: extracted.src } : {}),
        },
      });
    }
  } finally {
    if (extracted) {
      rmSync(extracted.dir, { recursive: true, force: true });
    }
  }
  return extracted && { commit: extracted.commit };
}

/** Serves both apps' `dist` on their fixed ports; close the returned servers when done. */
export async function startPreviews() {
  // Vite's preview config must match the build, even if callers exported custom paths.
  Object.assign(process.env, productionEnv);
  return Promise.all(
    apps.map((app) =>
      preview({
        root: app.root,
        preview: { port: app.port, strictPort: true, host: '127.0.0.1' },
      }),
    ),
  );
}

/**
 * Opens an experiment with only the given components rendered, in a fresh browser context.
 * `errors` collects uncaught page errors from the start of navigation. `storage` adds
 * `localStorage` entries, such as the filter page's item count.
 */
export async function openExperiment(browser, app, experiment, components, storage = {}) {
  const settings = Object.fromEntries(
    componentNames.map((name) => [`render${name}`, components.includes(name)]),
  );
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(
    (entries) => {
      for (const [key, value] of Object.entries(entries)) {
        localStorage.setItem(key, value);
      }
    },
    { 'base-ui:perf-settings': JSON.stringify(settings), ...storage },
  );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${app.port}${app.prefix}${experiment}`);
  return { page, errors };
}

// Extracted inside `packages/solid`, so the old source resolves that package's dependencies
// and `imports`. Test files are left out so no test runner picks them up meanwhile.
function extractBaseline(ref) {
  const commit = execFileSync('git', ['rev-parse', '--verify', `${ref}^{commit}`], {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();
  const dir = path.join(repoRoot, 'packages/solid/.baseline', commit);
  rmSync(dir, { recursive: true, force: true });
  execFileSync('mkdir', ['-p', dir]);
  const archive = execFileSync(
    'git',
    ['archive', commit, 'packages/solid/src', 'packages/solid/package.json'],
    { cwd: repoRoot, maxBuffer: 256 * 1024 * 1024 },
  );
  execFileSync('tar', ['-x', '--strip-components=2', '--exclude=*.test.*', '-C', dir], {
    input: archive,
  });
  return { commit, dir, src: path.join(dir, 'src') };
}
