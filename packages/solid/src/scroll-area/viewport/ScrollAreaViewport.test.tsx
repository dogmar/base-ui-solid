import { captureRenderError, describeConformance } from '#test-utils';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Show, createSignal, flush } from 'solid-js';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { ScrollArea } from '..';
import { SCROLL_TIMEOUT } from '../constants';

class ResizeObserverStub {
  observe() {}

  unobserve() {}

  disconnect() {}
}

describe('<ScrollArea.Viewport />', () => {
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
});
