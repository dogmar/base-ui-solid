// Fails when PORTING.md names a file that no longer exists, or says `name` in `file` and the file
// no longer contains `name`. Run it after moving, renaming or deleting files in this package.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const packageRoot = path.resolve(import.meta.dirname, '..');
const repoRoot = path.resolve(packageRoot, '../..');
const documentPath = path.join(packageRoot, 'PORTING.md');
// Example names that stand for any file.
const PLACEHOLDERS = new Set(['Foo.test.tsx']);
const FILE_EXTENSION = /\.(tsx?|mts|mjs|js|md|json)$/;
const SEARCH_ROOTS = [
  'packages/solid/src',
  'packages/solid/test',
  'packages/react/src',
  'packages/utils/src',
];

const lines = readFileSync(documentPath, 'utf8').split('\n');
const fileNames = indexFileNames();
const problems = [];

lines.forEach((line, index) => {
  for (const [, token] of line.matchAll(/`([^`\s]+)`/g)) {
    if (isPathLike(token) && !resolve(token)) {
      problems.push(`${index + 1}: \`${token}\` does not exist`);
    }
  }
  for (const [, name, token] of line.matchAll(/`([A-Za-z_$][\w$]*)` in `([^`\s]+)`/g)) {
    const file = isPathLike(token) ? resolve(token) : undefined;
    if (file && statSync(file).isFile() && !readFileSync(file, 'utf8').includes(name)) {
      problems.push(`${index + 1}: \`${name}\` is not in \`${token}\``);
    }
  }
});

if (problems.length > 0) {
  console.error(
    `PORTING.md has stale references:\n${problems.map((problem) => `  line ${problem}`).join('\n')}`,
  );
  console.error('Update the rule to match the code, or the code to match the rule.');
  process.exitCode = 1;
}

/** Paths and file names, as opposed to package names, globs, JSX or lint rule ids. */
function isPathLike(token) {
  if (PLACEHOLDERS.has(token) || /[<>*{}()=]/.test(token) || token.startsWith('@')) {
    return false;
  }
  if (FILE_EXTENSION.test(token)) {
    return true;
  }
  return /^(\.\.?\/|src\/|packages\/|internals\/|utils\/|solid-utils\/|base-utils\/)/.test(token);
}

/** The existing file or directory a reference points at, trying the places PORTING.md uses. */
function resolve(token) {
  const relative = token.replace(/^(\.\.\/)+/, '').replace(/\/$/, '');
  if (!relative.includes('/')) {
    const matches = fileNames.get(relative);
    if (matches) {
      return matches[0];
    }
  }
  const bases = [packageRoot, path.join(packageRoot, 'src'), repoRoot];
  const suffixes = ['', '.ts', '.tsx', '/index.ts'];
  for (const base of bases) {
    for (const suffix of suffixes) {
      const candidate = path.join(base, relative + suffix);
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return undefined;
}

function indexFileNames() {
  const names = new Map();
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(full);
      } else {
        names.set(entry.name, [...(names.get(entry.name) ?? []), full]);
      }
    }
  };
  for (const root of SEARCH_ROOTS) {
    visit(path.join(repoRoot, root));
  }
  return names;
}
