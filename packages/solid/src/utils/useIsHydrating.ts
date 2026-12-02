import { createSignal, isHydrating, createEffect } from 'solid-js';
import { isServer } from '@solidjs/web';

/** Matches server output through hydration, then switches to client-only values. */
export function useIsHydrating() {
  const [hydrating, setHydrating] = createSignal(isServer || isHydrating(), { ownedWrite: true });
  createEffect(
    () => undefined,
    () => {
      setHydrating(false);
    },
  );
  return hydrating;
}
