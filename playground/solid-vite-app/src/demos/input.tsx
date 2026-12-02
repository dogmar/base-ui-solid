import { Input } from '@base-ui/solid/input';
import styles from 'docs/src/app/(docs)/react/components/input/demos/hero/css-modules/index.module.css';

export default function ExampleInput() {
  return (
    <label class={styles.Label}>
      Name
      <Input placeholder="e.g. Colm Tuite" class={styles.Input} />
    </label>
  );
}
