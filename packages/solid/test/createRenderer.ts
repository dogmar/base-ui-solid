import { configure, render as testingLibraryRender } from '@solidjs/testing-library';
import { flush } from 'solid-js';
import userEvent from '@testing-library/user-event';
import { vi, beforeEach, afterEach } from 'vitest';
import { flushMicrotasks, waitSingleFrame } from './wait';

configure({
  eventWrapper(callback) {
    const result = callback();
    flush();
    return result;
  },
  async asyncWrapper(callback) {
    const result = await callback();
    await flushMicrotasks();
    if (!vi.isFakeTimers() && !vi.isMockFunction(requestAnimationFrame)) {
      await waitSingleFrame();
      await flushMicrotasks();
    }
    return result;
  },
});

/** Render under a Solid owner and settle effects before returning, like the React test renderer. */
export function createRenderer(
  config: {
    clockOptions?: Parameters<typeof vi.useFakeTimers>[0];
    userEventOptions?: Parameters<typeof userEvent.setup>[0];
  } = {},
) {
  async function render(
    element: Parameters<typeof testingLibraryRender>[0],
    options?: Parameters<typeof testingLibraryRender>[1],
  ) {
    const result = testingLibraryRender(element, options);
    flush();
    await Promise.resolve();
    flush();
    if (!vi.isFakeTimers() && !vi.isMockFunction(requestAnimationFrame)) {
      await waitSingleFrame();
      await flushMicrotasks();
    }
    const user = userEvent.setup({
      ...(vi.isFakeTimers() ? { advanceTimers: vi.advanceTimersByTimeAsync } : undefined),
      ...config.userEventOptions,
    });
    return { ...result, user };
  }
  const clock = {
    withFakeTimers() {
      beforeEach(() => {
        vi.useFakeTimers(config.clockOptions);
      });
      afterEach(() => vi.useRealTimers());
    },
    tick(ms: number) {
      vi.advanceTimersByTime(ms);
      flush();
    },
  };
  return { render, clock };
}
