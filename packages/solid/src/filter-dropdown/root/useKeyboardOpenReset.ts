import { createRenderEffect } from 'solid-js';
import type { Accessor } from 'solid-js';
import { useTimeout } from '../../solid-utils/timers';

interface KeyboardOpenStore {
  select: (key: 'open') => boolean;
  set: (key: 'keyboardOpen', value: boolean) => void;
}

/**
 * A keyboard open is recorded with the open request, so a controlled close that bypasses it, or a
 * controlled `open` that ignores it, must not leave the next programmatic open looking like one.
 * An ignored request is cleared a task later, once a controlled `open` prop could have caught up
 * with it.
 *
 * Solid port note: `open` and `keyboardOpen` are accessors.
 */
export function useKeyboardOpenReset(
  store: KeyboardOpenStore,
  open: Accessor<boolean>,
  keyboardOpen: Accessor<boolean>,
) {
  const timeout = useTimeout();
  createRenderEffect(open, (isOpen) => {
    if (!isOpen) {
      store.set('keyboardOpen', false);
    }
  });
  createRenderEffect(
    () => ({ open: open(), keyboardOpen: keyboardOpen() }),
    (current) => {
      if (current.open || !current.keyboardOpen) {
        return;
      }
      timeout.start(0, () => {
        if (!store.select('open')) {
          store.set('keyboardOpen', false);
        }
      });
    },
  );
}
