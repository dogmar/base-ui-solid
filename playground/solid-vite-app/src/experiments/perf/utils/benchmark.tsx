import { createSignal, flush, onCleanup } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Timeout } from '@base-ui/solid/base-utils/useTimeout';
import styles from '../perf.module.css';

const DOM_SETTLE_QUIET_WINDOW_MS = 32;

export default function PerformanceBenchmark(props: { children?: JSX.Element }) {
  const [showBenchmark, setShowBenchmark] = createSignal(false);
  const [isRunning, setIsRunning] = createSignal(false);
  const [shouldRemoveOutliers, setShouldRemoveOutliers] = createSignal(true);
  const settleTimeout = new Timeout();
  let root: HTMLDivElement | undefined;
  let cancelMeasurement: (() => void) | undefined;
  let disposed = false;
  onCleanup(() => {
    disposed = true;
    cancelMeasurement?.();
    settleTimeout.clear();
  });

  function measureDomSettled() {
    const start = performance.now();
    let lastMutationAt = start;
    return new Promise<number>((resolve) => {
      const observer = new MutationObserver(() => {
        lastMutationAt = performance.now();
        settleTimeout.start(DOM_SETTLE_QUIET_WINDOW_MS, finish);
      });
      function finish() {
        observer.disconnect();
        settleTimeout.clear();
        cancelMeasurement = undefined;
        resolve(Math.max(0, lastMutationAt - start));
      }
      cancelMeasurement = finish;
      if (root) {
        observer.observe(root, {
          attributes: true,
          childList: true,
          characterData: true,
          subtree: true,
        });
      }
      settleTimeout.start(DOM_SETTLE_QUIET_WINDOW_MS, finish);
      setShowBenchmark(true);
      flush();
    });
  }

  async function runBenchmark(iterations: number, warmupIterations: number) {
    if (isRunning()) {
      console.warn('Benchmark is already running.');
      return;
    }
    console.log(`Running benchmark: ${iterations} iterations (+${warmupIterations} warmup)...`);
    setIsRunning(true);
    try {
      const results: number[] = [];
      for (let i = 0; i < iterations + warmupIterations && !disposed; i += 1) {
        setShowBenchmark(false);
        flush();
        // eslint-disable-next-line no-await-in-loop
        const duration = await measureDomSettled();
        if (i >= warmupIterations) {
          results.push(Math.round(duration * 10) / 10);
        }
      }
      if (!disposed) {
        logResults(shouldRemoveOutliers() ? removeOutliers(results) : results);
      }
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <div>
      <div class="flex flex-wrap items-baseline gap-2">
        <button
          type="button"
          class={styles.button}
          disabled={isRunning()}
          onClick={() => setShowBenchmark(!showBenchmark())}
        >
          Toggle
        </button>
        {[10, 20, 50].map((count) => (
          <button
            type="button"
            class={styles.button}
            disabled={isRunning()}
            onClick={() => runBenchmark(count, 5)}
          >
            Run {count}
          </button>
        ))}
        <label>
          <input
            type="checkbox"
            checked={shouldRemoveOutliers()}
            onChange={(event) => setShouldRemoveOutliers(event.currentTarget.checked)}
          />{' '}
          Remove outliers
        </label>
        <span role="status">
          {isRunning() ? 'Running…' : 'Ready — results appear in the console'}
        </span>
      </div>
      <div ref={root}>{showBenchmark() && props.children}</div>
    </div>
  );
}

function logResults(results: number[]) {
  console.log(results);
  console.log(
    'Average:',
    Math.round((results.reduce((a, b) => a + b, 0) / results.length) * 10) / 10,
  );
  console.log(
    'Std Dev:',
    (() => {
      const avg = results.reduce((a, b) => a + b, 0) / results.length;
      const squareDiffs = results.map((value) => {
        const diff = value - avg;
        return diff * diff;
      });
      const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / squareDiffs.length;
      return +Math.sqrt(avgSquareDiff).toFixed(2);
    })(),
  );
}

function removeOutliers(data: number[]) {
  const sortedData = data.slice().sort((a, b) => a - b);
  const q1Index = Math.floor(sortedData.length / 4);
  const q3Index = Math.floor((sortedData.length * 3) / 4);
  const q1 = sortedData[q1Index];
  const q3 = sortedData[q3Index];
  const iqr = q3 - q1;
  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;

  return data.filter((value) => value >= lowerBound && value <= upperBound);
}
