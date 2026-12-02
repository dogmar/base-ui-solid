import { createSignal } from 'solid-js';
import { Progress } from '@base-ui/solid/progress';
import styles from 'docs/src/app/(docs)/react/components/progress/demos/hero/css-modules/index.module.css';

export default function ExampleProgress() {
  const [value, setValue] = createSignal(20);

  // Simulate changes

  return (
    <>
      <button type="button" onClick={() => setValue((n) => (n >= 100 ? 0 : n + 20))}>
        Advance progress
      </button>
      <Progress.Root class={styles.Progress} value={value()}>
        <Progress.Label class={styles.Label}>Export data</Progress.Label>
        <Progress.Value class={styles.Value} />
        <Progress.Track class={styles.Track}>
          <Progress.Indicator class={styles.Indicator} />
        </Progress.Track>
      </Progress.Root>
    </>
  );
}
