import { $PROXY, createStore } from 'solid-js';
import type { Component } from 'solid-js';
import type { createRenderer } from './createRenderer';
import { act } from './wait';

/** Update props without replacing the component instance, like upstream's setProps. */
export async function renderWithProps<P extends object>(
  render: ReturnType<typeof createRenderer>['render'],
  Component: Component<P>,
  initialProps: P,
) {
  // Track each prop separately. Reading children must not remount its subtree when a
  // sibling prop changes, and a JSX getter must execute under the component's provider.
  function readers(props: Partial<P>) {
    return Object.fromEntries(Object.keys(props).map((key) => [key, () => props[key as keyof P]]));
  }
  const [read, update] = createStore(readers(initialProps));
  const props = createView({
    keys: () => new Set(Object.keys(read)),
    get: (key) => read[key]?.(),
  }) as P;
  const result = await render(() => <Component {...props} />);
  return {
    ...result,
    setProps: (next: Partial<P>) =>
      act(async () => {
        update((draft) => {
          Object.assign(draft, readers(next));
        });
      }),
  };
}

/**
 * A read-only object view over a key set and a getter, usable with object spread, `in`,
 * `for...in` and Solid's `merge`/`spread`. Key and value reads are both tracked.
 */
function createView(source: {
  keys: () => Set<string>;
  get: (key: string) => any;
}): Record<string, any> {
  return new Proxy(
    {},
    {
      get(_target, key) {
        return typeof key === 'string' ? source.get(key) : undefined;
      },
      has(_target, key) {
        // `$PROXY` makes Solid's `merge`/`spread` walk the keys on every run, so props added
        // by `setProps` apply.
        if (key === $PROXY) {
          return true;
        }
        return typeof key === 'string' && source.keys().has(key);
      },
      ownKeys() {
        return [...source.keys()];
      },
      getOwnPropertyDescriptor(_target, key) {
        if (typeof key !== 'string' || !source.keys().has(key)) {
          return undefined;
        }
        return { configurable: true, enumerable: true, get: () => source.get(key) };
      },
    },
  );
}
