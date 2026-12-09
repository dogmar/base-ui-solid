// Repeats the check in `./index` rather than importing it, which would be circular.
const isJSDOM = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);

// Test files don't load Node types.
interface NodeProcess {
  getBuiltinModule(id: 'node:v8'): { setFlagsFromString: (flags: string) => void };
  getBuiltinModule(id: 'node:vm'): { runInNewContext: (code: string) => () => void };
}

/**
 * Forces garbage collection a few times, letting pending tasks (and in a browser, animation frames)
 * run between collections, so a test can assert through a `WeakRef` that an object was released.
 * jsdom collects through V8's `gc` in Node. A browser needs the Chrome DevTools Protocol, so call
 * it only in Chromium there (`it.skipIf(!isBlink)`).
 *
 * jsdom caches the results of selector queries, its own and the components', so an element that a
 * query returned can stay alive there after it is removed. Check element release in Chromium.
 */
export async function collectGarbage() {
  if (!isJSDOM) {
    const { cdp } = await import('vitest/browser');
    for (let i = 0; i < 3; i += 1) {
      // Pending frame and task callbacks still hold what they will use, such as a queued focus
      // target, so let them run first.
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve));
      });
      // eslint-disable-next-line no-await-in-loop
      await cdp().send('HeapProfiler.collectGarbage');
    }
    return;
  }

  const nodeProcess = process as unknown as NodeProcess;
  nodeProcess.getBuiltinModule('node:v8').setFlagsFromString('--expose-gc');
  const gc = nodeProcess.getBuiltinModule('node:vm').runInNewContext('gc');

  for (let i = 0; i < 3; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => {
      setTimeout(resolve);
    });
    gc();
  }
}
