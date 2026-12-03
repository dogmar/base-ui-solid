import { createEffect, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';

/**
 * Calls `onChange` whenever the reactive `value` changes (not on the initial run).
 * Solid port of `useValueChanged`.
 */
export function useValueChanged<T>(value: Accessor<T>, onChange: (previousValue: T) => void) {
  let previous = untrack(value);
  createEffect(value, (current) => {
    if (previous !== current) {
      onChange(previous);
    }
    previous = current;
  });
}
