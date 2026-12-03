import { Errored } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/testing-library';
import { flushMicrotasks } from './wait';

/** Capture a render error without also reporting it as an uncaught browser exception. */
export async function captureRenderError(element: () => JSX.Element) {
  let caught: unknown;
  render(() => (
    <Errored
      fallback={(error) => {
        caught = error();
        return null;
      }}
    >
      {element()}
    </Errored>
  ));
  await flushMicrotasks();
  return () => {
    if (caught !== undefined) {
      throw caught;
    }
  };
}
