// Run by `.githooks/pre-commit`. When a commit touches the Solid package or its playground, checks
// the staged files' working-tree contents: formatting, lint, types and PORTING.md references.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const SOLID_PATHS = ['packages/solid/', 'playground/solid-vite-app/'];

const staged = execFileSync(
  'git',
  ['diff', '--cached', '--name-only', '--diff-filter=ACMRD', '-z'],
  { cwd: repoRoot, encoding: 'utf8' },
)
  .split('\0')
  .filter((file) => SOLID_PATHS.some((prefix) => file.startsWith(prefix)));

if (staged.length === 0) {
  process.exit(0);
}

const existing = staged.filter((file) => existsSync(path.join(repoRoot, file)));
const lintable = existing.filter((file) => /\.(js|mjs|ts|tsx|mts|md)$/.test(file));
const typed = (prefix) =>
  staged.some((file) => file.startsWith(prefix) && /\.(ts|tsx|mts)$/.test(file));

const checks = [
  existing.length > 0 && {
    name: 'Prettier',
    command: [
      'pnpm',
      'exec',
      'prettier',
      '--check',
      '--ignore-unknown',
      '--ignore-path',
      '.lintignore',
      ...existing,
    ],
  },
  lintable.length > 0 && {
    name: 'ESLint',
    command: [
      'pnpm',
      'exec',
      'eslint',
      '--cache',
      '--max-warnings',
      '0',
      '--no-warn-ignored',
      ...lintable,
    ],
  },
  typed('packages/solid/') && {
    name: 'TypeScript (packages/solid)',
    // The package's own TypeScript, as in its `typescript` script; the root pins another major.
    command: [
      'pnpm',
      '-C',
      'packages/solid',
      'exec',
      'tsc',
      '-p',
      'tsconfig.json',
      '--incremental',
      '--tsBuildInfoFile',
      'node_modules/.cache/tsc/tsconfig.tsbuildinfo',
    ],
  },
  typed('playground/solid-vite-app/') && {
    name: 'TypeScript (playground/solid-vite-app)',
    command: ['pnpm', '-C', 'playground/solid-vite-app', 'exec', 'tsc', '-b'],
  },
  staged.some((file) => file.startsWith('packages/solid/')) && {
    name: 'PORTING.md references',
    command: ['node', 'packages/solid/scripts/checkPortingReferences.mjs'],
  },
].filter(Boolean);

const failed = [];
for (const check of checks) {
  const [command, ...args] = check.command;
  const result = spawnSync(command, args, { cwd: repoRoot, stdio: 'inherit' });
  if (result.status !== 0) {
    failed.push(check.name);
  }
}

if (failed.length > 0) {
  console.error(`\npre-commit: ${failed.join(', ')} failed. Fix the files and stage them again.`);
  process.exit(1);
}
