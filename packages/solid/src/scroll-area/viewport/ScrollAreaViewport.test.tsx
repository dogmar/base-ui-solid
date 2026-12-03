import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { CDPSession } from '@vitest/browser-playwright';
import { DirectionProvider } from '@base-ui/solid/direction-provider';
import {
  createRenderer,
  isJSDOM,
  waitSingleFrame,
  act,
  flushMicrotasks,
  captureRenderError,
  describeConformance,
} from '#test-utils';
import { Show, createSignal, flush } from 'solid-js';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { ownerDocument } from '../../base-utils/owner';
import { platform } from '../../base-utils/platform';
import { ScrollArea } from '..';
import { SCROLL_TIMEOUT } from '../constants';

class ResizeObserverStub {
  observe() {}

  unobserve() {}

  disconnect() {}
}

describe('<ScrollArea.Viewport />', () => {
  const { render: renderUpstream } = createRenderer();
  it('does not use a presentational role on the focusable viewport', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport tabindex={0} data-testid="viewport" />
      </ScrollArea.Root>
    ));
    flush();

    const viewport = screen.getByTestId('viewport');

    expect(viewport).not.toHaveAttribute('role', 'presentation');
    expect(viewport).toHaveAttribute('tabindex', '0');
  });

  it('handles a user scroll callback unmounting the viewport', () => {
    const [mounted, setMounted] = createSignal(true);

    render(() => (
      <ScrollArea.Root>
        <Show when={mounted()}>
          <ScrollArea.Viewport
            data-testid="viewport"
            onScroll={() => {
              setMounted(false);
              flush();
            }}
          />
        </Show>
      </ScrollArea.Root>
    ));
    flush();

    expect(() => fireEvent.scroll(screen.getByTestId('viewport'))).not.toThrow();
    flush();
    expect(screen.queryByTestId('viewport')).toBe(null);
  });

  describe('data-scrolling attribute', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function renderScrollArea() {
      render(() => (
        <ScrollArea.Root data-testid="root" style={{ width: '200px', height: '200px' }}>
          <ScrollArea.Viewport data-testid="viewport" style={{ width: '100%', height: '100%' }}>
            <div style={{ width: '1000px', height: '1000px' }} />
          </ScrollArea.Viewport>
        </ScrollArea.Root>
      ));
      flush();
    }

    it('adds [data-scrolling] attribute when viewport is scrolled', () => {
      renderScrollArea();

      const viewport = screen.getByTestId('viewport');

      expect(viewport).not.toHaveAttribute('data-scrolling');

      fireEvent.pointerEnter(viewport);
      fireEvent.scroll(viewport, { target: { scrollTop: 1 } });
      flush();

      expect(viewport).toHaveAttribute('data-scrolling', '');

      vi.advanceTimersByTime(SCROLL_TIMEOUT);
      flush();

      expect(viewport).not.toHaveAttribute('data-scrolling');

      // Test horizontal scrolling
      fireEvent.pointerEnter(viewport);
      fireEvent.scroll(viewport, { target: { scrollLeft: 1 } });
      flush();

      expect(viewport).toHaveAttribute('data-scrolling', '');

      vi.advanceTimersByTime(SCROLL_TIMEOUT);
      flush();

      expect(viewport).not.toHaveAttribute('data-scrolling');
    });

    it('ignores data-scrolling during programmatic scroll', () => {
      renderScrollArea();

      const viewport = screen.getByTestId('viewport');

      // No user interaction before the scroll event, as with `scrollTo()`.
      fireEvent.scroll(viewport, { target: { scrollTop: 1 } });
      flush();

      expect(viewport).not.toHaveAttribute('data-scrolling');
    });

    it('adds [data-scrolling] in touch modality even when the gesture delivers no events', () => {
      renderScrollArea();

      const viewport = screen.getByTestId('viewport');

      // The initial touch is delivered normally and establishes touch modality.
      fireEvent.pointerDown(viewport, { pointerType: 'touch' });
      flush();

      // A touch that catches an in-flight momentum scroll or rubber-band
      // bounce is consumed natively by WebKit: no touch/pointer events fire
      // for the whole gesture, only scroll events after an arbitrary pause.
      vi.advanceTimersByTime(200);
      fireEvent.scroll(viewport, { target: { scrollTop: 1 } });
      flush();

      expect(viewport).toHaveAttribute('data-scrolling', '');

      vi.advanceTimersByTime(SCROLL_TIMEOUT);
      flush();

      expect(viewport).not.toHaveAttribute('data-scrolling');
    });

    it('keeps ignoring programmatic scrolls in mouse modality', () => {
      renderScrollArea();

      const viewport = screen.getByTestId('viewport');

      fireEvent.pointerDown(viewport, { pointerType: 'mouse' });
      flush();

      vi.advanceTimersByTime(200);
      fireEvent.scroll(viewport, { target: { scrollTop: 1 } });
      flush();

      vi.advanceTimersByTime(SCROLL_TIMEOUT);
      flush();

      expect(viewport).not.toHaveAttribute('data-scrolling');
    });

    it('restores programmatic scroll suppression after modality flips back to mouse', () => {
      renderScrollArea();

      const root = screen.getByTestId('root');
      const viewport = screen.getByTestId('viewport');

      fireEvent.pointerDown(viewport, { pointerType: 'touch' });
      flush();
      fireEvent.scroll(viewport, { target: { scrollTop: 1 } });
      flush();

      expect(viewport).toHaveAttribute('data-scrolling', '');

      vi.advanceTimersByTime(SCROLL_TIMEOUT);
      flush();

      expect(viewport).not.toHaveAttribute('data-scrolling');

      // A mouse pointermove on the root (not the viewport, whose own
      // handlers mark user interaction) switches back to mouse modality.
      fireEvent.pointerMove(root, { pointerType: 'mouse' });
      flush();
      fireEvent.scroll(viewport, { target: { scrollTop: 2 } });
      flush();

      expect(viewport).not.toHaveAttribute('data-scrolling');
    });

    it('removes [data-scrolling] after timeout', () => {
      renderScrollArea();

      const viewport = screen.getByTestId('viewport');

      // Start scrolling
      fireEvent.pointerEnter(viewport);
      fireEvent.scroll(viewport, { target: { scrollTop: 1 } });
      flush();

      expect(viewport).toHaveAttribute('data-scrolling', '');

      // Wait less than timeout - should still be scrolling
      vi.advanceTimersByTime(SCROLL_TIMEOUT - 1);
      flush();

      expect(viewport).toHaveAttribute('data-scrolling', '');

      // Wait for remaining timeout
      vi.advanceTimersByTime(1);
      flush();

      expect(viewport).not.toHaveAttribute('data-scrolling');
    });
  });

  it('throws a descriptive error when rendered outside <ScrollArea.Root>', async () => {
    expect(await captureRenderError(() => <ScrollArea.Viewport />)).toThrow(
      'Base UI: ScrollAreaRootContext is missing. ScrollArea parts must be placed within <ScrollArea.Root>.',
    );
  });

  describe('subtree animations', () => {
    // jsdom has no `ResizeObserver`, which gates the animation-settled recompute.
    beforeEach(() => {
      vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });

    it('does not throw after mount without the Web Animations API', () => {
      vi.useFakeTimers();

      render(() => (
        <ScrollArea.Root>
          <ScrollArea.Viewport
            ref={(node: HTMLDivElement | null) => {
              if (node) {
                Object.defineProperties(node, {
                  getAnimations: { configurable: true, value: undefined },
                });
              }
            }}
          />
        </ScrollArea.Root>
      ));
      flush();

      expect(() => vi.runAllTimers()).not.toThrow();
    });

    it.each([
      { name: 'no infinite animation', infiniteTiming: undefined },
      { name: 'infinite iterations', infiniteTiming: { iterations: Infinity } },
      { name: 'infinite duration', infiniteTiming: { duration: Infinity, iterations: 1 } },
    ])(
      'recomputes overflow after a subtree animation finishes with $name',
      async ({ infiniteTiming }) => {
        let scrollWidth = 100;
        let resolveAnimation: () => void = () => {};
        const finished = new Promise<void>((resolve) => {
          resolveAnimation = resolve;
        });
        const getAnimations = vi.fn(
          () =>
            [
              { finished },
              ...(infiniteTiming
                ? [
                    {
                      finished: new Promise<void>(() => {}),
                      effect: { getTiming: () => infiniteTiming },
                    },
                  ]
                : []),
            ] as unknown as Animation[],
        );

        render(() => (
          <ScrollArea.Root data-testid="root">
            <ScrollArea.Viewport
              ref={(node: HTMLDivElement | null) => {
                if (node) {
                  Object.defineProperties(node, {
                    clientHeight: { configurable: true, value: 100 },
                    clientWidth: { configurable: true, value: 100 },
                    scrollHeight: { configurable: true, value: 100 },
                    scrollWidth: { configurable: true, get: () => scrollWidth },
                    getAnimations: { configurable: true, value: getAnimations },
                  });
                }
              }}
            />
            <ScrollArea.Scrollbar orientation="horizontal" keepMounted>
              <ScrollArea.Thumb />
            </ScrollArea.Scrollbar>
          </ScrollArea.Root>
        ));
        flush();

        const root = screen.getByTestId('root');
        await waitFor(() => expect(getAnimations).toHaveBeenCalled());
        expect(root).not.toHaveAttribute('data-has-overflow-x');

        scrollWidth = 1000;
        resolveAnimation();
        await finished;

        await waitFor(() => expect(root).toHaveAttribute('data-has-overflow-x'));
      },
    );

    afterEach(() => vi.restoreAllMocks());

    it.skipIf(!platform.engine.blink)(
      'releases a completed animation target while another animation is paused',
      async () => {
        const { cdp } = await import('vitest/browser');
        const session = cdp() as CDPSession;
        let targetRef: WeakRef<HTMLDivElement> | undefined;
        let animationsRead = false;

        await renderUpstream(() => (
          <ScrollArea.Root>
            <ScrollArea.Viewport
              data-testid="viewport"
              ref={(node) => {
                if (!node || node.firstElementChild) {
                  return;
                }

                const target = ownerDocument(node).createElement('div');
                const pausedTarget = ownerDocument(node).createElement('div');
                node.append(target, pausedTarget);
                targetRef = new WeakRef(target);

                for (const element of [target, pausedTarget]) {
                  element
                    .animate({ opacity: [0, 1] }, { duration: 1000, fill: 'forwards' })
                    .pause();
                }

                // A spy would retain the Animation objects in its recorded results.
                const getAnimations = node.getAnimations.bind(node);
                node.getAnimations = (options?: GetAnimationsOptions) => {
                  animationsRead = true;
                  return getAnimations(options);
                };
              }}
            />
          </ScrollArea.Root>
        ));

        await waitFor(() => expect(animationsRead).toBe(true));

        const viewport = screen.getByTestId('viewport');
        viewport.firstElementChild!.getAnimations()[0].finish();
        await act(async () => {
          await flushMicrotasks();
        });
        viewport.firstElementChild!.remove();
        await waitSingleFrame();

        await session.send('HeapProfiler.collectGarbage');

        expect(targetRef!.deref()).toBeUndefined();
        expect(viewport.firstElementChild!.getAnimations()[0].playState).toBe('paused');
      },
    );

    it.each([
      ['no infinite animation', undefined],
      ['infinite iterations', { iterations: Infinity }],
      ['infinite duration', { duration: Infinity, iterations: 1 }],
    ] as const)(
      'recomputes overflow after a subtree animation finishes with %s',
      async (_description, infiniteTiming) => {
        vi.spyOn(ResizeObserver.prototype, 'observe').mockImplementation(() => {});
        let scrollWidth = 100;
        let resolveAnimation: () => void = () => {};
        const finished = new Promise<void>((resolve) => {
          resolveAnimation = resolve;
        });
        const getAnimations = vi.fn(
          () =>
            [
              { finished },
              ...(infiniteTiming
                ? [
                    {
                      finished: new Promise<void>(() => {}),
                      effect: { getTiming: () => infiniteTiming },
                    },
                  ]
                : []),
            ] as unknown as Animation[],
        );

        await renderUpstream(() => (
          <ScrollArea.Root data-testid="root">
            <ScrollArea.Viewport
              ref={(node) => {
                if (node) {
                  Object.defineProperties(node, {
                    clientHeight: { configurable: true, value: 100 },
                    clientWidth: { configurable: true, value: 100 },
                    scrollHeight: { configurable: true, value: 100 },
                    scrollWidth: { configurable: true, get: () => scrollWidth },
                    getAnimations: { configurable: true, value: getAnimations },
                  });
                }
              }}
            />
            <ScrollArea.Scrollbar orientation="horizontal" keepMounted>
              <ScrollArea.Thumb />
            </ScrollArea.Scrollbar>
          </ScrollArea.Root>
        ));

        const root = screen.getByTestId('root');
        await waitFor(() => expect(getAnimations).toHaveBeenCalled());
        expect(root).not.toHaveAttribute('data-has-overflow-x');

        scrollWidth = 1000;
        await act(async () => {
          resolveAnimation();
          await finished;
        });

        await waitFor(() => expect(root).toHaveAttribute('data-has-overflow-x'));
      },
    );

    it('ignores an animation finishing after its viewport unmounts', async () => {
      let resolveAnimation: () => void = () => {};
      const finished = new Promise<void>((resolve) => {
        resolveAnimation = resolve;
      });
      const getAnimations = vi.fn(() => [{ finished }] as unknown as Animation[]);

      function App() {
        const [mounted, setMounted] = createSignal(true);

        return (
          <>
            <button type="button" onClick={() => setMounted(false)}>
              unmount
            </button>
            <ScrollArea.Root>
              {mounted() && (
                <ScrollArea.Viewport
                  data-testid="viewport"
                  ref={(node) => {
                    if (node) {
                      Object.defineProperty(node, 'getAnimations', {
                        configurable: true,
                        value: getAnimations,
                      });
                    }
                  }}
                />
              )}
            </ScrollArea.Root>
          </>
        );
      }

      const { user } = await renderUpstream(() => <App />);
      await waitFor(() => expect(getAnimations).toHaveBeenCalled());

      await user.click(screen.getByRole('button', { name: 'unmount' }));
      expect(screen.queryByTestId('viewport')).toBe(null);

      await act(async () => {
        resolveAnimation();
        await finished;
      });
    });
  });

  describeConformance(
    (props) => <ScrollArea.Viewport {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <ScrollArea.Root>{node()}</ScrollArea.Root>);
      },
    }),
  );

  describe.skipIf(isJSDOM)('without the Web Animations API', () => {
    const { render: renderWithClock, clock } = createRenderer();

    clock.withFakeTimers();

    it('does not throw after mount', async () => {
      await renderWithClock(() => (
        <ScrollArea.Root>
          <ScrollArea.Viewport
            ref={(node) => {
              if (node) {
                Object.defineProperties(node, {
                  getAnimations: { configurable: true, value: undefined },
                });
              }
            }}
          />
        </ScrollArea.Root>
      ));

      expect(() => vi.runOnlyPendingTimers()).not.toThrow();
    });
  });

  describe.skipIf(isJSDOM)('overflow data attributes (viewport)', () => {
    const VIEWPORT_SIZE = 200;
    const SCROLLABLE_CONTENT_SIZE = 1000;

    it('applies data attributes on viewport', async () => {
      await renderUpstream(() => (
        <ScrollArea.Root style={{ width: `${VIEWPORT_SIZE}px`, height: `${VIEWPORT_SIZE}px` }}>
          <ScrollArea.Viewport data-testid="viewport" style={{ width: '100%', height: '100%' }}>
            <div
              style={{
                width: `${SCROLLABLE_CONTENT_SIZE}px`,
                height: `${SCROLLABLE_CONTENT_SIZE}px`,
              }}
            />
          </ScrollArea.Viewport>
        </ScrollArea.Root>
      ));

      const viewport = screen.getByTestId('viewport');

      await waitFor(() => {
        expect({
          hasOverflowX: viewport.hasAttribute('data-has-overflow-x'),
          hasOverflowY: viewport.hasAttribute('data-has-overflow-y'),
          overflowXStart: viewport.hasAttribute('data-overflow-x-start'),
          overflowXEnd: viewport.hasAttribute('data-overflow-x-end'),
          overflowYStart: viewport.hasAttribute('data-overflow-y-start'),
          overflowYEnd: viewport.hasAttribute('data-overflow-y-end'),
        }).toEqual({
          hasOverflowX: true,
          hasOverflowY: true,
          overflowXStart: false,
          overflowXEnd: true,
          overflowYStart: false,
          overflowYEnd: true,
        });
      });
    });
  });

  // Only Safari reports an out-of-range `scrollTop`/`scrollLeft` while rubber-banding, and the
  // browser clamps the property on assignment, so the getter is mocked to emulate it against
  // real layout.
  describe.skipIf(isJSDOM)('overscroll feedback', () => {
    const VIEWPORT_SIZE = 200;
    const CONTENT_SIZE = 1000;
    const MAX_SCROLL = CONTENT_SIZE - VIEWPORT_SIZE;

    async function renderScrollArea(
      orientation: 'vertical' | 'horizontal',
      textDirection: 'ltr' | 'rtl' = 'ltr',
    ) {
      await renderUpstream(() => (
        <DirectionProvider direction={textDirection}>
          <ScrollArea.Root
            style={{
              width: `${VIEWPORT_SIZE}px`,
              height: `${VIEWPORT_SIZE}px`,
              direction: textDirection,
            }}
          >
            <ScrollArea.Viewport data-testid="viewport" style={{ width: '100%', height: '100%' }}>
              <div
                style={{
                  width: orientation === 'horizontal' ? `${CONTENT_SIZE}px` : '100%',
                  height: orientation === 'vertical' ? `${CONTENT_SIZE}px` : '100%',
                }}
              />
            </ScrollArea.Viewport>
            <ScrollArea.Scrollbar orientation={orientation} data-testid="scrollbar" keepMounted>
              <ScrollArea.Thumb data-testid="thumb" />
            </ScrollArea.Scrollbar>
          </ScrollArea.Root>
        </DirectionProvider>
      ));

      const viewport = screen.getByTestId('viewport') as HTMLDivElement;
      const scrollbar = screen.getByTestId('scrollbar');
      const thumb = screen.getByTestId('thumb');
      const axis = orientation === 'vertical' ? 'height' : 'width';
      await waitFor(() => expect(thumb.getBoundingClientRect()[axis]).toBeGreaterThan(0));

      return { viewport, scrollbar, thumb };
    }

    function overscroll(viewport: HTMLDivElement, prop: 'scrollTop' | 'scrollLeft', value: number) {
      Object.defineProperty(viewport, prop, { configurable: true, get: () => value });
      fireEvent.scroll(viewport);
    }

    it('shrinks and pins the thumb to the start edge while overscrolling past the top', async () => {
      const { viewport, scrollbar, thumb } = await renderScrollArea('vertical');

      const restingHeight = thumb.getBoundingClientRect().height;

      overscroll(viewport, 'scrollTop', -50);

      // Shrinks, but damped by the content length rather than subtracting the raw pixels
      // (a 1:1 subtraction of 50px would collapse this thumb to its minimum size).
      await waitFor(() => expect(thumb.getBoundingClientRect().height).toBeLessThan(restingHeight));
      expect(thumb.getBoundingClientRect().height).toBeGreaterThan(restingHeight * 0.9);
      // Pinned to the top edge of the track.
      expect(thumb.getBoundingClientRect().top).toBeCloseTo(
        scrollbar.getBoundingClientRect().top,
        0,
      );
    });

    it('shrinks and pins the thumb to the end edge while overscrolling past the bottom', async () => {
      const { viewport, scrollbar, thumb } = await renderScrollArea('vertical');

      const restingHeight = thumb.getBoundingClientRect().height;

      overscroll(viewport, 'scrollTop', MAX_SCROLL + 50);

      await waitFor(() => expect(thumb.getBoundingClientRect().height).toBeLessThan(restingHeight));
      expect(thumb.getBoundingClientRect().height).toBeGreaterThan(restingHeight * 0.9);
      // Pinned to the bottom edge of the track.
      expect(thumb.getBoundingClientRect().bottom).toBeCloseTo(
        scrollbar.getBoundingClientRect().bottom,
        0,
      );
    });

    it('restores the resting thumb size once the viewport settles back into range', async () => {
      const { viewport, thumb } = await renderScrollArea('vertical');

      const restingHeight = thumb.getBoundingClientRect().height;

      overscroll(viewport, 'scrollTop', -50);
      await waitFor(() => expect(thumb.getBoundingClientRect().height).toBeLessThan(restingHeight));

      overscroll(viewport, 'scrollTop', 100);
      await waitFor(() =>
        expect(thumb.getBoundingClientRect().height).toBeCloseTo(restingHeight, 0),
      );
    });

    it('shrinks and pins the horizontal thumb to the inline start while overscrolling (LTR)', async () => {
      const { viewport, scrollbar, thumb } = await renderScrollArea('horizontal');

      const restingWidth = thumb.getBoundingClientRect().width;

      overscroll(viewport, 'scrollLeft', -50);

      await waitFor(() => expect(thumb.getBoundingClientRect().width).toBeLessThan(restingWidth));
      expect(thumb.getBoundingClientRect().width).toBeGreaterThan(restingWidth * 0.9);
      // Inline start is the left edge in LTR.
      expect(thumb.getBoundingClientRect().left).toBeCloseTo(
        scrollbar.getBoundingClientRect().left,
        0,
      );
    });

    it('shrinks and pins the horizontal thumb to the inline end while overscrolling (LTR)', async () => {
      const { viewport, scrollbar, thumb } = await renderScrollArea('horizontal');

      const restingWidth = thumb.getBoundingClientRect().width;

      overscroll(viewport, 'scrollLeft', MAX_SCROLL + 50);

      await waitFor(() => expect(thumb.getBoundingClientRect().width).toBeLessThan(restingWidth));
      expect(thumb.getBoundingClientRect().width).toBeGreaterThan(restingWidth * 0.9);
      // Inline end is the right edge in LTR.
      expect(thumb.getBoundingClientRect().right).toBeCloseTo(
        scrollbar.getBoundingClientRect().right,
        0,
      );
    });

    it('shrinks and pins the horizontal thumb to the inline start while overscrolling (RTL)', async () => {
      const { viewport, scrollbar, thumb } = await renderScrollArea('horizontal', 'rtl');

      const restingWidth = thumb.getBoundingClientRect().width;

      // RTL scrolls from 0 toward `-MAX_SCROLL`; overscrolling the inline start goes positive.
      overscroll(viewport, 'scrollLeft', 50);

      await waitFor(() => expect(thumb.getBoundingClientRect().width).toBeLessThan(restingWidth));
      expect(thumb.getBoundingClientRect().width).toBeGreaterThan(restingWidth * 0.9);
      // Inline start is the right edge in RTL.
      expect(thumb.getBoundingClientRect().right).toBeCloseTo(
        scrollbar.getBoundingClientRect().right,
        0,
      );
    });

    it('shrinks and pins the horizontal thumb to the inline end while overscrolling (RTL)', async () => {
      const { viewport, scrollbar, thumb } = await renderScrollArea('horizontal', 'rtl');

      const restingWidth = thumb.getBoundingClientRect().width;

      // RTL overscroll past the inline end goes beyond `-MAX_SCROLL`.
      overscroll(viewport, 'scrollLeft', -(MAX_SCROLL + 50));

      await waitFor(() => expect(thumb.getBoundingClientRect().width).toBeLessThan(restingWidth));
      expect(thumb.getBoundingClientRect().width).toBeGreaterThan(restingWidth * 0.9);
      // Inline end is the left edge in RTL.
      expect(thumb.getBoundingClientRect().left).toBeCloseTo(
        scrollbar.getBoundingClientRect().left,
        0,
      );
    });
  });
});
