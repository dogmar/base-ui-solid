/* eslint-disable no-console -- This CLI prints profile reports. */
/* eslint-disable no-await-in-loop -- Profile one framework at a time to avoid competing for CPU. */
// Profiles the mount benchmark (`Run 10`) in unminified production builds and prints compact
// tables: CPU time per component or hook, a call tree under one function, or allocations.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { apps, buildApps, componentNames, openExperiment, startPreviews } from './apps.mjs';

const { values } = parseArgs({
  options: {
    framework: { type: 'string', default: 'both' },
    experiment: { type: 'string', default: 'contained-triggers' },
    components: { type: 'string', default: 'Dialog' },
    mode: { type: 'string', default: 'cpu' },
    under: { type: 'string' },
    depth: { type: 'string', default: '3' },
    top: { type: 'string', default: '25' },
    baseline: { type: 'string' },
    'skip-build': { type: 'boolean', default: false },
    save: { type: 'string' },
  },
});
const components = values.components === 'none' ? [] : values.components.split(',');
const frameworks =
  values.framework === 'both' ? ['React', 'Solid'] : [capitalize(values.framework)];
const top = Number(values.top);
if (components.some((name) => !componentNames.includes(name))) {
  throw new Error(`--components must be \`none\` or names from ${componentNames.join(',')}.`);
}
if (frameworks.some((name) => !['React', 'Solid'].includes(name))) {
  throw new Error('--framework must be react, solid, or both.');
}
if (!['cpu', 'heap'].includes(values.mode)) {
  throw new Error('--mode must be cpu or heap.');
}

// The benchmark function whose call stack contains each measured mount.
const MEASURE = 'measureDomSettled';
// Frames that count as an owner: hooks, `create*Store`, and component parts such as `PopoverRoot`.
const OWNER =
  /^(use[A-Z]\w*|create[A-Z]\w*Store|[A-Z]\w*(Root|Trigger|Portal|Positioner|Popup|Interactions|Impl|Internal|Store|Component))$/;

if (!values['skip-build']) {
  buildApps({ minify: false, baseline: values.baseline });
}
const servers = await startPreviews();
const browser = await chromium.launch();
try {
  for (const name of frameworks) {
    const app = apps.find((candidate) => candidate.name === name);
    const { page, errors } = await openExperiment(browser, app, values.experiment, components);
    try {
      const profile = await profileRun(page, values.mode);
      if (errors.length) {
        throw new Error(`${name}: ${errors.join('; ')}`);
      }
      console.log(`\n## ${name}: ${values.experiment}, ${values.components}, ${values.mode}`);
      if (values.mode === 'heap') {
        reportHeap(profile);
      } else if (values.under) {
        reportTree(profile, values.under, Number(values.depth));
      } else {
        reportCpu(profile);
      }
      if (values.save) {
        await mkdir(values.save, { recursive: true });
        const file = path.join(
          values.save,
          `${name.toLowerCase()}-${values.experiment}.${values.mode === 'heap' ? 'heapprofile' : 'cpuprofile'}`,
        );
        await writeFile(file, JSON.stringify(profile));
        console.log(`Saved ${file} (open it in Chrome DevTools).`);
      }
    } finally {
      await page.context().close();
    }
  }
} finally {
  await browser.close();
  await Promise.all(
    servers.map(
      (server) =>
        new Promise((resolve, reject) => {
          server.httpServer.close((error) => (error ? reject(error) : resolve()));
        }),
    ),
  );
}

/** Records a CPU or sampling heap profile around the page's `Run 10` mount benchmark. */
async function profileRun(page, mode) {
  await page.getByLabel('Remove outliers').uncheck();
  const cdp = await page.context().newCDPSession(page);
  if (mode === 'heap') {
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.startSampling', {
      samplingInterval: 1024,
      includeObjectsCollectedByMajorGC: true,
      includeObjectsCollectedByMinorGC: true,
    });
  } else {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
    await cdp.send('Profiler.start');
  }
  const finished = page.waitForEvent('console', {
    predicate: (message) => message.text().startsWith('Std Dev:'),
    timeout: 180_000,
  });
  await page.getByRole('button', { name: 'Run 10', exact: true }).click();
  await finished;
  const { profile } = await cdp.send(
    mode === 'heap' ? 'HeapProfiler.stopSampling' : 'Profiler.stop',
  );
  return profile;
}

function cpuGraph(profile) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parents = new Map();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) {
      parents.set(child, node.id);
    }
  }
  return { nodes, parents };
}

/** Time inside the measured mounts, attributed to the innermost owner frame. */
function reportCpu(profile) {
  const { nodes, parents } = cpuGraph(profile);
  const owners = new Map();
  const selfTimes = new Map();
  let measured = 0;
  let gc = 0;
  profile.samples.forEach((id, index) => {
    const delta = profile.timeDeltas[index + 1] ?? 0;
    const leaf = nodes.get(id);
    if (leaf.callFrame.functionName === '(garbage collector)') {
      gc += delta;
      return;
    }
    let owner;
    let inside = false;
    for (let current = id; current != null; current = parents.get(current)) {
      const functionName = baseName(nodes.get(current).callFrame.functionName);
      owner ??= OWNER.test(functionName) ? functionName : undefined;
      if (functionName === MEASURE) {
        inside = true;
        break;
      }
    }
    if (!inside) {
      return;
    }
    measured += delta;
    add(owners, owner ?? '(no owner: framework or benchmark)', delta);
    add(selfTimes, frameName(leaf), delta);
  });
  console.log(`Inside ${MEASURE}: ${ms(measured)}. Garbage collection, whole run: ${ms(gc)}.`);
  printTable('Time by owner (innermost hook or part)', owners, measured);
  printTable('Self time by function', selfTimes, measured);
}

/** Merged call tree under every outermost frame named `target`. */
function reportTree(profile, target, depth) {
  const { nodes, parents } = cpuGraph(profile);
  const selfTimes = new Map();
  profile.samples.forEach((id, index) => add(selfTimes, id, profile.timeDeltas[index + 1] ?? 0));
  const inclusive = new Map();
  for (const node of profile.nodes.toReversed()) {
    // Children always have higher ids than their parent in V8 CPU profiles.
    inclusive.set(
      node.id,
      (selfTimes.get(node.id) ?? 0) +
        (node.children ?? []).reduce((sum, child) => sum + inclusive.get(child), 0),
    );
  }
  const matches = (node) => baseName(node.callFrame.functionName) === target;
  const roots = profile.nodes.filter((node) => {
    if (!matches(node)) {
      return false;
    }
    for (let current = parents.get(node.id); current != null; current = parents.get(current)) {
      if (matches(nodes.get(current))) {
        return false;
      }
    }
    return true;
  });
  const total = roots.reduce((sum, node) => sum + inclusive.get(node.id), 0);
  console.log(`${target}: ${ms(total)} across ${roots.length} call sites`);
  const minimum = total / 100;
  // `budget` counts branching levels; single-child wrapper frames don't use it up.
  const print = (ids, level, budget) => {
    const groups = new Map();
    for (const id of ids) {
      for (const child of nodes.get(id).children ?? []) {
        const key = frameName(nodes.get(child));
        groups.set(key, [...(groups.get(key) ?? []), child]);
      }
    }
    const rows = [...groups].map(([key, children]) => ({
      key,
      children,
      time: children.reduce((sum, child) => sum + inclusive.get(child), 0),
      self: children.reduce((sum, child) => sum + (selfTimes.get(child) ?? 0), 0),
    }));
    const shown = rows.filter((row) => row.time >= minimum).sort((a, b) => b.time - a.time);
    const passThrough = shown.length === 1 && shown[0].self < minimum;
    for (const row of shown) {
      console.log(`${'  '.repeat(level)}${ms(row.time)} (self ${ms(row.self)}) ${row.key}`);
      const nextBudget = passThrough ? budget : budget - 1;
      if (nextBudget > 0) {
        print(row.children, level + 1, nextBudget);
      }
    }
  };
  print(
    roots.map((node) => node.id),
    1,
    depth,
  );
}

/** Bytes allocated during the run, by owner and by allocating function. */
function reportHeap(profile) {
  const owners = new Map();
  const leaves = new Map();
  let total = 0;
  const walk = (node, owner) => {
    const functionName = baseName(node.callFrame.functionName);
    const nextOwner = OWNER.test(functionName) ? functionName : owner;
    if (node.selfSize) {
      total += node.selfSize;
      add(owners, nextOwner ?? '(no owner: framework or benchmark)', node.selfSize);
      add(leaves, frameName(node), node.selfSize);
    }
    for (const child of node.children) {
      walk(child, nextOwner);
    }
  };
  walk(profile.head, undefined);
  console.log(`Sampled allocations, whole run: ${(total / 1e6).toFixed(1)} MB`);
  printTable('Allocation by owner (innermost hook or part)', owners, total, mb);
  printTable('Allocation by function', leaves, total, mb);
}

function printTable(title, values, total, format = ms) {
  console.log(`\n${title}`);
  for (const [key, value] of [...values].sort((a, b) => b[1] - a[1]).slice(0, top)) {
    const share = `${((100 * value) / total).toFixed(1)}%`;
    console.log(`${format(value).padStart(10)} ${share.padStart(6)}  ${key}`);
  }
}

function frameName(node) {
  const { functionName, url, lineNumber } = node.callFrame;
  const file = url ? `${url.split('/').pop()}:${lineNumber + 1}` : 'native';
  return `${baseName(functionName) || '(anonymous)'} ${file}`;
}

// Bundlers rename clashing functions to `name$1`.
function baseName(functionName) {
  return functionName.replace(/\$\d+$/, '');
}

function add(map, key, value) {
  map.set(key, (map.get(key) ?? 0) + value);
}

function ms(microseconds) {
  return `${(microseconds / 1000).toFixed(1)} ms`;
}

function mb(bytes) {
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
