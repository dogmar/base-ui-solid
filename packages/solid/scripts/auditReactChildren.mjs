#!/usr/bin/env node
/**
 * Flags React components whose `children` handling needs Solid's `children()` once ported.
 *
 * React reads `children` as a plain value; a Solid children getter builds its nodes on every read.
 * So a React component that reads `children` more than once, inspects it, or renders it into a
 * portal ports to Solid code that should resolve the children once with `children()`
 * (PORTING.md rules 32 and 32a). This is advisory: it points at files to review during an upstream
 * sync. `pnpm lint:children` checks the ported Solid code itself.
 *
 * Usage (from packages/solid):
 *   pnpm audit:react-children --range <from>..<to>   React files changed upstream in that range
 *   pnpm audit:react-children <file> [<file> ...]    specific files under packages/react/src
 *   pnpm audit:react-children --all                  every React source file
 *   add --json for machine-readable output
 *
 * Verdicts:
 *   wrap    resolve the children once with `children()` in the Solid port
 *   manual  the React code walks the element tree (`isValidElement`, `Children.*`,
 *           `cloneElement`, `.props.children`); `children()` cannot express that, port by hand
 * Notes:
 *   inside provider  the React code renders `children` inside a context provider: call
 *                    `children()` inside that provider in Solid, not in the component body, or the
 *                    children are created outside the context (PORTING.md rule 32b)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const solidRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(solidRoot, '..', '..');
const reactSrc = path.join(repoRoot, 'packages', 'react', 'src');
const solidSrc = path.join(solidRoot, 'src');

const PROVIDER_TAG = /(Context|Provider)(\.Provider)?$/;
const PORTAL_TAG = /^(FloatingPortal|FloatingPortalLite|Portal)$/;
const INTROSPECTION =
  /\bisValidElement\b|\bChildren\.(map|toArray|count|only|forEach)\b|\bcloneElement\b|\.props\.children\b/;

/** Classifies every component or hook in one React source file. */
export function classifySource(text, fileName = 'file.tsx') {
  const sourceFile = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const results = [];

  ts.forEachChild(sourceFile, (statement) => {
    for (const { name, fn } of functionsOf(statement)) {
      const analysis = analyzeFunction(fn, sourceFile);
      if (analysis.reads.length === 0) {
        continue;
      }
      results.push({ name, ...analysis, ...verdictOf(analysis) });
    }
  });
  return results;
}

/** Top-level components and hooks: declarations and `const X = (...) => ...` (also wrapped). */
function functionsOf(statement) {
  if (ts.isFunctionDeclaration(statement) && statement.body && statement.name) {
    return [{ name: statement.name.text, fn: statement }];
  }
  if (!ts.isVariableStatement(statement)) {
    return [];
  }
  const found = [];
  for (const declaration of statement.declarationList.declarations) {
    let init = declaration.initializer;
    // forwardRef(fn), React.memo(fn)
    while (init && ts.isCallExpression(init) && init.arguments.length > 0) {
      init = init.arguments[0];
    }
    if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
      found.push({ name: declaration.name.getText(), fn: init });
    }
  }
  return found;
}

function analyzeFunction(fn, sourceFile) {
  const propsName =
    fn.parameters[0] && ts.isIdentifier(fn.parameters[0].name) ? fn.parameters[0].name.text : null;
  const reads = [];
  let insideProvider = false;
  let intoPortal = false;

  function readKind(node) {
    const parent = node.parent;
    if (
      ts.isJsxExpression(parent) &&
      (ts.isJsxElement(parent.parent) || ts.isJsxFragment(parent.parent))
    ) {
      for (let ancestor = parent.parent; ancestor && ancestor !== fn; ancestor = ancestor.parent) {
        if (ts.isJsxElement(ancestor)) {
          const tag = ancestor.openingElement.tagName.getText(sourceFile);
          if (PROVIDER_TAG.test(tag)) {
            insideProvider = true;
          }
          if (PORTAL_TAG.test(tag)) {
            intoPortal = true;
          }
        }
      }
      return 'render';
    }
    if (ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent)) {
      return 'render';
    }
    if (
      ts.isShorthandPropertyAssignment(parent) ||
      (ts.isPropertyAssignment(parent) && parent.initializer === node)
    ) {
      return 'render';
    }
    if (
      ts.isCallExpression(parent) &&
      /createPortal$/.test(parent.expression.getText(sourceFile))
    ) {
      intoPortal = true;
      return 'render';
    }
    return 'inspect';
  }

  function isChildrenReference(node) {
    if (ts.isPropertyAccessExpression(node)) {
      return (
        node.name.text === 'children' &&
        ts.isIdentifier(node.expression) &&
        (node.expression.text === propsName || /props$/i.test(node.expression.text))
      );
    }
    if (!ts.isIdentifier(node) || node.text !== 'children') {
      return false;
    }
    const parent = node.parent;
    // Declarations, property names, attribute names and type positions are not reads.
    return !(
      (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
      (ts.isBindingElement(parent) && (parent.name === node || parent.propertyName === node)) ||
      (ts.isPropertyAssignment(parent) && parent.name === node) ||
      ts.isPropertySignature(parent) ||
      ts.isJsxAttribute(parent) ||
      ts.isParameter(parent) ||
      ts.isVariableDeclaration(parent) ||
      ts.isTypeReferenceNode(parent) ||
      ts.isQualifiedName(parent)
    );
  }

  function visit(node) {
    if (isChildrenReference(node)) {
      const position = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
      reads.push({ kind: readKind(node), line: position.line + 1 });
    }
    ts.forEachChild(node, visit);
  }
  ts.forEachChild(fn, visit);

  return {
    reads,
    insideProvider,
    intoPortal,
    introspection: INTROSPECTION.test(fn.getText(sourceFile)),
  };
}

function verdictOf({ reads, intoPortal, introspection }) {
  const reasons = [];
  if (reads.length > 1) {
    reasons.push(`read ${reads.length} times`);
  }
  if (reads.some((read) => read.kind === 'inspect')) {
    reasons.push('inspected');
  }
  if (intoPortal) {
    reasons.push('rendered into a portal');
  }
  if (introspection) {
    return { verdict: 'manual', reasons: ['walks the React element tree', ...reasons] };
  }
  return reasons.length > 0 ? { verdict: 'wrap', reasons } : { verdict: 'leave', reasons };
}

function solidCounterpart(reactFile) {
  const relative = path.relative(reactSrc, reactFile);
  const base = relative.replace(/\.(tsx?)$/, '');
  for (const extension of ['.tsx', '.ts']) {
    const candidate = path.join(solidSrc, base + extension);
    if (fs.existsSync(candidate)) {
      return path.relative(repoRoot, candidate);
    }
  }
  return null;
}

function isReactSource(file) {
  return /\.tsx?$/.test(file) && !/\.(test|spec)\.tsx?$|\.d\.ts$/.test(file);
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (isReactSource(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function filesFromArgs(args) {
  const rangeIndex = args.indexOf('--range');
  if (rangeIndex !== -1) {
    const range = args[rangeIndex + 1];
    const output = execFileSync('git', ['diff', '--name-only', range, '--', 'packages/react/src'], {
      cwd: repoRoot,
      encoding: 'utf8',
    });
    return output
      .split('\n')
      .filter((file) => file && isReactSource(file))
      .map((file) => path.join(repoRoot, file))
      .filter((file) => fs.existsSync(file));
  }
  if (args.includes('--all')) {
    return walk(reactSrc);
  }
  return args.filter((arg) => !arg.startsWith('--')).map((file) => path.resolve(file));
}

function main() {
  const args = process.argv.slice(2);
  const files = filesFromArgs(args);
  if (files.length === 0) {
    console.error(
      'Pass --range <from>..<to>, --all, or React source files. See the header of this script.',
    );
    process.exitCode = 2;
    return;
  }

  const findings = [];
  for (const file of files) {
    for (const result of classifySource(fs.readFileSync(file, 'utf8'), file)) {
      if (result.verdict === 'leave') {
        continue;
      }
      findings.push({
        react: path.relative(repoRoot, file),
        solid: solidCounterpart(file),
        component: result.name,
        verdict: result.verdict,
        reasons: result.reasons,
        insideProvider: result.insideProvider,
        reads: result.reads,
      });
    }
  }

  if (args.includes('--json')) {
    console.log(JSON.stringify(findings, null, 2));
    return;
  }
  console.log(`${files.length} React file(s) checked, ${findings.length} component(s) to review.`);
  for (const finding of findings) {
    const notes = [...finding.reasons];
    if (finding.insideProvider) {
      notes.push('inside provider: call children() inside it (rule 32b)');
    }
    console.log(
      `${finding.verdict.padEnd(6)} ${finding.component} (${finding.react}, lines ${finding.reads.map((read) => read.line).join(', ')})`,
    );
    console.log(`       ${notes.join('; ')}`);
    console.log(`       Solid: ${finding.solid ?? 'no file at the mirrored path'}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
