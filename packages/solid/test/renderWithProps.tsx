import { createSignal } from 'solid-js';
import type { Component } from 'solid-js';
import type { createRenderer } from './createRenderer';
import { act } from './wait';

/** Update props without replacing the component instance, like upstream's setProps. */
export async function renderWithProps<P extends object>(
  render: ReturnType<typeof createRenderer>['render'],
  Component: Component<P>,
  initialProps: P,
) {
  const [props, setProps] = createSignal(() => initialProps);
  const result = await render(() => <Component {...props()} />);
  return {
    ...result,
    setProps: (next: Partial<P>) =>
      act(async () => {
        // Keep children getters lazy so they execute under the component's provider.
        setProps((previous) =>
          Object.defineProperties({} as P, {
            ...Object.getOwnPropertyDescriptors(previous),
            ...Object.getOwnPropertyDescriptors(next),
          }),
        );
      }),
  };
}
