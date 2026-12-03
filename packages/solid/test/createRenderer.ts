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

type FakeTimerOptions = Parameters<typeof vi.useFakeTimers>[0];

/** Options of the fake clock that `clock.withFakeTimers()` installed for the current test. */
let activeClockOptions: FakeTimerOptions | null = null;

/**
 * user-event waits for a `setTimeout(delay)` between steps. Under fake timers that wait only ends
 * when the fake clock moves, so it must be advanced manually, unless the clock already follows
 * real time (`shouldAdvanceTime`). In that case, leave the clock alone like the React test
 * renderer does: each step then takes a real tick of the clock, so faked animation frames (such
 * as the one a trigger waits for before opening on mousedown) run between steps. Advancing by
 * the step's 0ms delay instead would never reach the next frame, so whether it ran would depend
 * on how much real time the test happened to take.
 */
function getUserEventTimerOptions(): Parameters<typeof userEvent.setup>[0] {
  if (!vi.isFakeTimers() || activeClockOptions?.shouldAdvanceTime) {
    return undefined;
  }
  return { advanceTimers: vi.advanceTimersByTimeAsync };
}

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
      ...getUserEventTimerOptions(),
      ...config.userEventOptions,
    });
    return { ...result, user };
  }
  const clock = {
    withFakeTimers() {
      beforeEach(() => {
        vi.useFakeTimers(config.clockOptions);
        activeClockOptions = config.clockOptions ?? {};
      });
      afterEach(() => {
        vi.useRealTimers();
        activeClockOptions = null;
      });
    },
    tick(ms: number) {
      vi.advanceTimersByTime(ms);
      flush();
    },
  };
  return { render, clock };
}
