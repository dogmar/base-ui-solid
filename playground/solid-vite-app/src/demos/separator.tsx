import { Separator } from '@base-ui/solid/separator';
import styles from 'docs/src/app/(docs)/react/components/separator/demos/hero/css-modules/index.module.css';

export default function ExampleSeparator() {
  return (
    <div class={styles.Container}>
      <a href="https://base-ui.com" class={styles.Link}>
        Home
      </a>
      <a href="https://base-ui.com" class={styles.Link}>
        Pricing
      </a>
      <a href="https://base-ui.com" class={styles.Link}>
        Blog
      </a>
      <a href="https://base-ui.com" class={styles.Link}>
        Support
      </a>

      <Separator orientation="vertical" class={styles.Separator} />

      <a href="https://base-ui.com" class={styles.Link}>
        Log in
      </a>
      <a href="https://base-ui.com" class={styles.Link}>
        Sign up
      </a>
    </div>
  );
}
