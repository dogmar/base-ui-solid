import { configure, render as testingLibraryRender } from '@solidjs/testing-library';
import { flush } from 'solid-js';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { flushMicrotasks } from './wait';

configure({
  eventWrapper(callback) {
    const result = callback();
    flush();
    return result;
  },
  async asyncWrapper(callback) {
    const result = await callback();
    await flushMicrotasks();
    return result;
  },
});

/** Render under a Solid owner and settle effects before returning, like the React test renderer. */
export function createRenderer() {
  async function render(
    element: Parameters<typeof testingLibraryRender>[0],
    options?: Parameters<typeof testingLibraryRender>[1],
  ) {
    const result = testingLibraryRender(element, options);
    flush();
    await Promise.resolve();
    flush();
    const user = userEvent.setup(
      vi.isFakeTimers() ? { advanceTimers: vi.advanceTimersByTimeAsync } : undefined,
    );
    return { ...result, user };
  }
  return { render };
}
