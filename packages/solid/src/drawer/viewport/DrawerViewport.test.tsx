import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { firePointer, isJSDOM } from '#test-utils';
import { Drawer } from '..';
import { REASONS } from '../../internals/reasons';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function pressAt(el: Element, x: number, y: number) {
  fireEvent.pointerDown(el, {
    button: 0,
    buttons: 1,
    pointerId: 1,
    clientX: x,
    clientY: y,
    pointerType: 'mouse',
    bubbles: true,
  });
}

function moveTo(el: Element, x: number, y: number) {
  fireEvent.pointerMove(el, {
    buttons: 1,
    pointerId: 1,
    clientX: x,
    clientY: y,
    pointerType: 'mouse',
    bubbles: true,
  });
}

function setHeight(element: HTMLElement | null, value: number) {
  if (element) {
    Object.defineProperty(element, 'offsetHeight', { configurable: true, value });
  }
}

type TimedPoint = { x: number; y: number; t: number };

// Replays a timestamped mouse gesture: the first point presses, the middle points move and the
// last point releases. Timestamps keep the release velocity independent of the runner's clock.
function timedGesture(el: Element, points: TimedPoint[]) {
  timedPress(el, points[0]);
  points.slice(1, -1).forEach((point) => {
    timedMove(el, point);
  });
  timedRelease(el, points[points.length - 1]);
}

function timedPress(el: Element, point: TimedPoint) {
  firePointer.down(el, {
    button: 0,
    buttons: 1,
    pointerId: 1,
    clientX: point.x,
    clientY: point.y,
    pointerType: 'mouse',
    bubbles: true,
    timeStamp: point.t,
  });
}

function timedMove(el: Element, point: TimedPoint) {
  firePointer.move(el, {
    buttons: 1,
    pointerId: 1,
    clientX: point.x,
    clientY: point.y,
    pointerType: 'mouse',
    bubbles: true,
    timeStamp: point.t,
  });
}

function timedRelease(el: Element, point: TimedPoint) {
  firePointer.up(el, {
    pointerId: 1,
    clientX: point.x,
    clientY: point.y,
    pointerType: 'mouse',
    bubbles: true,
    timeStamp: point.t,
  });
}

function releaseAt(el: Element, x: number, y: number) {
  fireEvent.pointerUp(el, {
    button: 0,
    buttons: 0,
    pointerId: 1,
    clientX: x,
    clientY: y,
    pointerType: 'mouse',
    bubbles: true,
  });
}

describe.skipIf(!isJSDOM)('<Drawer.Viewport />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders as a presentation container for the popup', async () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup" />
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));
    await settle();

    const viewport = screen.getByTestId('viewport');
    expect(viewport).toHaveAttribute('role', 'presentation');
    expect(viewport).toHaveAttribute('data-open');
    // The drawer viewport suppresses the generic nested dialog attribute.
    expect(viewport).not.toHaveAttribute('data-nested-dialog-open');
  });

  it('registers the non-passive document touchmove listener only while open', async () => {
    const [open, setOpen] = createSignal(false);
    const activeListeners = new Set<EventListenerOrEventListenerObject>();
    const addSpy = vi
      .spyOn(document, 'addEventListener')
      .mockImplementation(function addEventListener(this: Document, type, listener, options) {
        if (type === 'touchmove' && typeof options === 'object' && options.passive === false) {
          activeListeners.add(listener);
        }
        return EventTarget.prototype.addEventListener.call(this, type, listener, options);
      });
    const removeSpy = vi
      .spyOn(document, 'removeEventListener')
      .mockImplementation(function removeEventListener(this: Document, type, listener, options) {
        if (type === 'touchmove') {
          activeListeners.delete(listener);
        }
        return EventTarget.prototype.removeEventListener.call(this, type, listener, options);
      });

    try {
      render(() => (
        <Drawer.Root open={open()}>
          <Drawer.Portal keepMounted>
            <Drawer.Viewport>
              <Drawer.Popup>Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ));
      await settle();
      expect(activeListeners.size).toBe(0);

      setOpen(true);
      await settle();
      expect(activeListeners.size).toBe(1);

      setOpen(false);
      await settle();
      expect(activeListeners.size).toBe(0);
    } finally {
      addSpy.mockRestore();
      removeSpy.mockRestore();
    }
  });

  it('dismisses the drawer with a mouse swipe past the threshold', async () => {
    const handleOpenChange = vi.fn();
    render(() => (
      <Drawer.Root defaultOpen onOpenChange={handleOpenChange}>
        <Drawer.Portal>
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">Drawer content</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));
    await settle();

    const viewport = screen.getByTestId('viewport');
    const popup = screen.getByTestId('popup');

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;
    try {
      pressAt(viewport, 0, 0);
      moveTo(viewport, 0, 1);
      moveTo(viewport, 0, 120);
      releaseAt(viewport, 0, 120);
      await settle();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }

    expect(handleOpenChange).toHaveBeenCalledTimes(1);
    expect(handleOpenChange.mock.calls[0][0]).toBe(false);
    expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.swipe);
    expect(screen.queryByTestId('popup')).toBeNull();
  });

  it('does not dismiss on a swipe below the threshold', async () => {
    const handleOpenChange = vi.fn();
    render(() => (
      <Drawer.Root defaultOpen onOpenChange={handleOpenChange}>
        <Drawer.Portal>
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">Drawer content</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));
    await settle();

    const viewport = screen.getByTestId('viewport');
    const popup = screen.getByTestId('popup');

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;
    try {
      pressAt(viewport, 0, 0);
      moveTo(viewport, 0, 1);
      moveTo(viewport, 0, 6);
      releaseAt(viewport, 0, 6);
      await settle();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }

    expect(handleOpenChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('popup')).toBeInTheDocument();
  });

  it('does not start swipes from elements marked with data-base-ui-swipe-ignore', async () => {
    const handleOpenChange = vi.fn();
    render(() => (
      <Drawer.Root defaultOpen onOpenChange={handleOpenChange}>
        <Drawer.Portal>
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">
              <div data-base-ui-swipe-ignore data-testid="ignored">
                Ignored region
              </div>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));
    await settle();

    const viewport = screen.getByTestId('viewport');
    const ignored = screen.getByTestId('ignored');

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => ignored;
    try {
      pressAt(viewport, 0, 0);
      moveTo(viewport, 0, 1);
      moveTo(viewport, 0, 120);
      releaseAt(viewport, 0, 120);
      await settle();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }

    expect(handleOpenChange).not.toHaveBeenCalled();
  });

  it('does not start pointer swipes from within Drawer.Content', async () => {
    const handleOpenChange = vi.fn();
    render(() => (
      <Drawer.Root defaultOpen onOpenChange={handleOpenChange}>
        <Drawer.Portal>
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">
              <Drawer.Content data-testid="content">Content</Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));
    await settle();

    const viewport = screen.getByTestId('viewport');
    const content = screen.getByTestId('content');

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => content;
    try {
      pressAt(viewport, 0, 0);
      moveTo(viewport, 0, 1);
      moveTo(viewport, 0, 120);
      releaseAt(viewport, 0, 120);
      await settle();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }

    expect(handleOpenChange).not.toHaveBeenCalled();
  });

  describe('snap point releases', () => {
    it('does not dismiss from a fast swipe that was never attributed to the snap point axis', async () => {
      const handleOpenChange = vi.fn();
      const handleSnapPointChange = vi.fn();

      vi.useFakeTimers();
      try {
        // The taller point is declared first so the expected settle target is not simply the
        // first resolved snap point.
        render(() => (
          <Drawer.Root
            open
            onOpenChange={handleOpenChange}
            onSnapPointChange={handleSnapPointChange}
            snapPoints={['200px', '100px']}
            swipeDirection="down"
          >
            <Drawer.Portal>
              <Drawer.Viewport
                data-testid="viewport"
                ref={(element: HTMLElement) => setHeight(element, 400)}
              >
                <Drawer.Popup
                  data-testid="popup"
                  ref={(element: HTMLElement) => setHeight(element, 300)}
                >
                  Drawer
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ));
        await settle();

        const viewport = screen.getByTestId('viewport');
        const popup = screen.getByTestId('popup');
        const originalElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = () => popup;

        try {
          // A mostly horizontal flick: cumulative |deltaX| stays above |deltaY| on every
          // move so no swipe direction is ever attributed, while the final samples carry
          // fast downward velocity from the finger arcing down at lift.
          timedGesture(viewport, [
            { x: 100, y: 10, t: 1000 },
            { x: 120, y: 12, t: 1050 },
            { x: 200, y: 20, t: 1100 },
            { x: 240, y: 55, t: 1120 },
            { x: 240, y: 55, t: 1130 },
          ]);
          await settle();
        } finally {
          document.elementFromPoint = originalElementFromPoint;
        }

        expect(handleOpenChange).not.toHaveBeenCalled();
        // The release settles on the nearest snap point rather than dismissing.
        expect(handleSnapPointChange).not.toHaveBeenCalledWith(null, expect.anything());
        expect(handleSnapPointChange).toHaveBeenCalledWith('100px', expect.anything());
        expect(popup).not.toHaveAttribute('data-ending-style');
        expect(popup).not.toHaveAttribute('data-swipe-dismiss');
      } finally {
        vi.useRealTimers();
      }
    });

    it('clears nested swipe state after an attributed drag settles on a snap point', async () => {
      vi.useFakeTimers();
      try {
        render(() => (
          <Drawer.Root open swipeDirection="down">
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="parent-popup">
                  <Drawer.Root open snapPoints={['100px', '200px']} swipeDirection="down">
                    <Drawer.Portal>
                      <Drawer.Viewport
                        data-testid="child-viewport"
                        ref={(element: HTMLElement) => setHeight(element, 400)}
                      >
                        <Drawer.Popup
                          data-testid="child-popup"
                          ref={(element: HTMLElement) => setHeight(element, 300)}
                        >
                          Child
                        </Drawer.Popup>
                      </Drawer.Viewport>
                    </Drawer.Portal>
                  </Drawer.Root>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ));
        await settle();

        const parentPopup = screen.getByTestId('parent-popup');
        const childPopup = screen.getByTestId('child-popup');
        const childViewport = screen.getByTestId('child-viewport');
        const originalElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = () => childPopup;

        try {
          // A straight-down drag, so the swipe direction is attributed, ending in a
          // slight upward reversal: the reversal flips the sampled release velocity
          // against the drag so the release resolves through the slow fallback velocity
          // and settles back on the snap point.
          timedPress(childViewport, { x: 100, y: 10, t: 1000 });
          timedMove(childViewport, { x: 100, y: 24, t: 1050 });
          timedMove(childViewport, { x: 100, y: 48, t: 1150 });
          await settle();

          expect(parentPopup).toHaveAttribute('data-nested-drawer-swiping', '');
          expect(parentPopup.style.getPropertyValue('--drawer-swipe-progress')).not.toBe('0');

          timedMove(childViewport, { x: 100, y: 44, t: 1250 });
          timedRelease(childViewport, { x: 100, y: 44, t: 1600 });
          await settle();

          expect(childPopup).not.toHaveAttribute('data-ending-style');
          expect(childPopup).not.toHaveAttribute('data-swipe-dismiss');
          expect(parentPopup.style.getPropertyValue('--drawer-swipe-progress')).toBe('0');
          expect(parentPopup).not.toHaveAttribute('data-nested-drawer-swiping');
        } finally {
          document.elementFromPoint = originalElementFromPoint;
        }
      } finally {
        vi.useRealTimers();
      }
    });

    it('navigates snap points from a drag that was never attributed to the swipe axis', async () => {
      const handleOpenChange = vi.fn();
      const handleSnapPointChange = vi.fn();

      vi.useFakeTimers();
      try {
        render(() => (
          <Drawer.Root
            open
            onOpenChange={handleOpenChange}
            onSnapPointChange={handleSnapPointChange}
            snapPoints={['100px', '200px']}
            swipeDirection="down"
          >
            <Drawer.Portal>
              <Drawer.Viewport
                data-testid="viewport"
                ref={(element: HTMLElement) => setHeight(element, 400)}
              >
                <Drawer.Popup
                  data-testid="popup"
                  ref={(element: HTMLElement) => setHeight(element, 300)}
                >
                  Drawer
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ));
        await settle();

        const viewport = screen.getByTestId('viewport');
        const popup = screen.getByTestId('popup');
        const originalElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = () => popup;

        try {
          // A sustained diagonal drag: cumulative |deltaX| stays above |deltaY| on every
          // move so no direction is attributed, while the vertical component drags the
          // sheet 150px upward toward the taller snap point. The timestamps keep the
          // release slow, so the snap point is chosen by position.
          timedGesture(viewport, [
            { x: 300, y: 300, t: 1000 },
            { x: 280, y: 290, t: 1200 },
            { x: 200, y: 220, t: 1400 },
            { x: 140, y: 150, t: 1600 },
            { x: 140, y: 150, t: 2000 },
          ]);
          await settle();
        } finally {
          document.elementFromPoint = originalElementFromPoint;
        }

        expect(handleSnapPointChange).toHaveBeenCalledWith('200px', expect.anything());
        expect(handleOpenChange).not.toHaveBeenCalled();
        expect(popup).not.toHaveAttribute('data-ending-style');
      } finally {
        vi.useRealTimers();
      }
    });

    it('clears nested swipe state after an unattributed snap point gesture', async () => {
      vi.useFakeTimers();
      try {
        render(() => (
          <Drawer.Root open swipeDirection="down">
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="parent-popup">
                  <Drawer.Root open snapPoints={['100px', '200px']} swipeDirection="down">
                    <Drawer.Portal>
                      <Drawer.Viewport
                        data-testid="child-viewport"
                        ref={(element: HTMLElement) => setHeight(element, 400)}
                      >
                        <Drawer.Popup
                          data-testid="child-popup"
                          ref={(element: HTMLElement) => setHeight(element, 300)}
                        >
                          Child
                        </Drawer.Popup>
                      </Drawer.Viewport>
                    </Drawer.Portal>
                  </Drawer.Root>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ));
        await settle();

        const parentPopup = screen.getByTestId('parent-popup');
        const childPopup = screen.getByTestId('child-popup');
        const childViewport = screen.getByTestId('child-viewport');
        const originalElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = () => childPopup;

        try {
          // Mostly horizontal, so no swipe direction is attributed, but the vertical
          // component still drags the child sheet.
          timedPress(childViewport, { x: 100, y: 10, t: 1000 });
          timedMove(childViewport, { x: 120, y: 12, t: 1200 });
          timedMove(childViewport, { x: 200, y: 30, t: 1400 });
          await settle();

          expect(parentPopup).toHaveAttribute('data-nested-drawer-swiping', '');
          expect(parentPopup.style.getPropertyValue('--drawer-swipe-progress')).not.toBe('0');

          timedRelease(childViewport, { x: 200, y: 30, t: 1800 });
          await settle();

          expect(parentPopup.style.getPropertyValue('--drawer-swipe-progress')).toBe('0');
          expect(parentPopup).not.toHaveAttribute('data-nested-drawer-swiping');
        } finally {
          document.elementFromPoint = originalElementFromPoint;
        }
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps the resting snap point progress when a press never starts a swipe', async () => {
      render(() => (
        <Drawer.Root open snapPoints={['100px', '200px']} swipeDirection="down">
          <Drawer.Portal>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport
              data-testid="viewport"
              ref={(element: HTMLElement) => setHeight(element, 400)}
            >
              <Drawer.Popup
                data-testid="popup"
                ref={(element: HTMLElement) => setHeight(element, 300)}
              >
                <Drawer.Content data-testid="content">Drawer</Drawer.Content>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ));
      await settle();

      const backdrop = screen.getByTestId('backdrop');
      const content = screen.getByTestId('content');
      const originalElementFromPoint = document.elementFromPoint;
      document.elementFromPoint = () => content;

      expect(backdrop.style.getPropertyValue('--drawer-swipe-progress')).toBe('1');

      try {
        // A press inside `Drawer.Content` never starts a swipe, but it still reaches the
        // gesture hook's release handler, which reports progress carrying the last drag deltas.
        pressAt(content, 100, 100);
        releaseAt(content, 100, 100);
        await settle();
      } finally {
        document.elementFromPoint = originalElementFromPoint;
      }

      expect(backdrop.style.getPropertyValue('--drawer-swipe-progress')).toBe('1');
    });

    it('does not dismiss from an unattributed fast swipe with snapToSequentialPoints', async () => {
      const handleOpenChange = vi.fn();
      const handleSnapPointChange = vi.fn();

      vi.useFakeTimers();
      try {
        render(() => (
          <Drawer.Root
            open
            onOpenChange={handleOpenChange}
            onSnapPointChange={handleSnapPointChange}
            snapPoints={['100px', '200px']}
            snapToSequentialPoints
            swipeDirection="down"
          >
            <Drawer.Portal>
              <Drawer.Viewport
                data-testid="viewport"
                ref={(element: HTMLElement) => setHeight(element, 400)}
              >
                <Drawer.Popup
                  data-testid="popup"
                  ref={(element: HTMLElement) => setHeight(element, 300)}
                >
                  Drawer
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ));
        await settle();

        const viewport = screen.getByTestId('viewport');
        const popup = screen.getByTestId('popup');
        const originalElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = () => popup;

        try {
          // Same mostly horizontal flick as the non-sequential test, released from the
          // most-collapsed snap point so the sequential branch has no adjacent point to
          // advance to and decides to close.
          timedGesture(viewport, [
            { x: 100, y: 10, t: 1000 },
            { x: 120, y: 12, t: 1050 },
            { x: 200, y: 20, t: 1100 },
            { x: 240, y: 55, t: 1120 },
            { x: 240, y: 55, t: 1130 },
          ]);
          await settle();
        } finally {
          document.elementFromPoint = originalElementFromPoint;
        }

        expect(handleOpenChange).not.toHaveBeenCalled();
        expect(handleSnapPointChange).not.toHaveBeenCalledWith(null, expect.anything());
        expect(handleSnapPointChange).toHaveBeenCalledWith('100px', expect.anything());
        expect(popup).not.toHaveAttribute('data-ending-style');
        expect(popup).not.toHaveAttribute('data-swipe-dismiss');
      } finally {
        vi.useRealTimers();
      }
    });

    it('does not start swipe dismissal when closing the snap point is canceled', async () => {
      const handleOpenChange = vi.fn();
      const handleSnapPointChange = vi.fn(
        (
          nextSnapPoint: Drawer.Root.SnapPoint | null,
          eventDetails: Drawer.Root.SnapPointChangeEventDetails,
        ) => {
          if (nextSnapPoint === null) {
            eventDetails.cancel();
          }
        },
      );

      vi.useFakeTimers();
      try {
        render(() => (
          <Drawer.Root
            open
            defaultSnapPoint="100px"
            onOpenChange={handleOpenChange}
            onSnapPointChange={handleSnapPointChange}
            snapPoints={['100px', '200px']}
            snapToSequentialPoints
            swipeDirection="down"
          >
            <Drawer.Portal>
              <Drawer.Viewport
                data-testid="viewport"
                ref={(element: HTMLElement) => setHeight(element, 400)}
              >
                <Drawer.Popup
                  data-testid="popup"
                  ref={(element: HTMLElement) => setHeight(element, 300)}
                >
                  Drawer
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        ));
        await settle();

        const viewport = screen.getByTestId('viewport');
        const popup = screen.getByTestId('popup');
        const releaseAttributes: string[] = [];
        const observer = new MutationObserver((records) => {
          records.forEach((record) => {
            if (record.attributeName) {
              releaseAttributes.push(record.attributeName);
            }
          });
        });
        observer.observe(popup, {
          attributeFilter: ['data-ending-style', 'data-swipe-dismiss'],
          attributes: true,
        });

        const originalElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = () => popup;

        try {
          timedGesture(viewport, [
            { x: 100, y: 10, t: 1000 },
            { x: 100, y: 30, t: 1050 },
            { x: 100, y: 80, t: 1100 },
            { x: 100, y: 100, t: 1120 },
          ]);
          await settle();
        } finally {
          document.elementFromPoint = originalElementFromPoint;
          observer.disconnect();
        }

        expect(handleSnapPointChange).toHaveBeenCalledWith(null, expect.anything());
        expect(handleOpenChange).not.toHaveBeenCalled();
        expect(releaseAttributes).toEqual([]);
        expect(popup).not.toHaveAttribute('data-ending-style');
        expect(popup).not.toHaveAttribute('data-swipe-dismiss');
      } finally {
        vi.useRealTimers();
      }
    });

    it.each([
      { name: 'without snapToSequentialPoints', snapToSequentialPoints: false },
      { name: 'with snapToSequentialPoints', snapToSequentialPoints: true },
    ])(
      'settles on the nearest snap point when an unattributed drag ends past the last snap point $name',
      async ({ snapToSequentialPoints }) => {
        const handleOpenChange = vi.fn();
        const handleSnapPointChange = vi.fn();

        vi.useFakeTimers();
        try {
          render(() => (
            <Drawer.Root
              open
              onOpenChange={handleOpenChange}
              onSnapPointChange={handleSnapPointChange}
              snapPoints={['200px', '100px']}
              defaultSnapPoint="100px"
              snapToSequentialPoints={snapToSequentialPoints}
              swipeDirection="down"
            >
              <Drawer.Portal>
                <Drawer.Viewport
                  data-testid="viewport"
                  ref={(element: HTMLElement) => setHeight(element, 400)}
                >
                  <Drawer.Popup
                    data-testid="popup"
                    ref={(element: HTMLElement) => setHeight(element, 300)}
                  >
                    Drawer
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.Root>
          ));
          await settle();

          const viewport = screen.getByTestId('viewport');
          const popup = screen.getByTestId('popup');
          const originalElementFromPoint = document.elementFromPoint;
          document.elementFromPoint = () => popup;

          try {
            // A slow diagonal drag that never attributes a direction and ends nearer the closed
            // position than to any snap point, so the release resolves through the close branch.
            timedGesture(viewport, [
              { x: 100, y: 100, t: 1000 },
              { x: 200, y: 120, t: 1100 },
              { x: 300, y: 170, t: 1400 },
              { x: 400, y: 190, t: 1900 },
              { x: 400, y: 190, t: 1950 },
            ]);
            await settle();
          } finally {
            document.elementFromPoint = originalElementFromPoint;
          }

          expect(handleOpenChange).not.toHaveBeenCalled();
          expect(handleSnapPointChange).not.toHaveBeenCalledWith(null, expect.anything());
          expect(handleSnapPointChange).toHaveBeenCalledWith('100px', expect.anything());
          expect(popup).not.toHaveAttribute('data-ending-style');
        } finally {
          vi.useRealTimers();
        }
      },
    );
  });
});
