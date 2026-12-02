import { createStore } from 'solid-js';
import type { Component } from 'solid-js';
import { createView } from '../src/internals/propsChain';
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
