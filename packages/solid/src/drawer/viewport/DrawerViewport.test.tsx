import {
  createRenderer,
  act,
  flushMicrotasks,
  describeConformance,
  firePointer,
  isJSDOM,
} from '#test-utils';
import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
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
  const { render: renderUpstream } = createRenderer();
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

  describeConformance(
    (props) => <Drawer.Viewport {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Drawer.Root open>
            <Drawer.Portal>{node()}</Drawer.Portal>
          </Drawer.Root>
        ));
      },
    }),
  );

  it('clears text selection on swipe start', async () => {
    await renderUpstream(() => (
      <Drawer.Root open>
        <Drawer.Portal>
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">
              <Drawer.Content>
                <span data-testid="text">Selectable</span>
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const text = screen.getByTestId('text');
    expect(text.firstChild).toBeTruthy();

    const selection = window.getSelection();
    expect(selection).not.toBeNull();
    if (!selection || !text.firstChild) {
      return;
    }

    const range = document.createRange();
    range.setStart(text.firstChild, 0);
    range.setEnd(text.firstChild, 5);
    selection.removeAllRanges();
    selection.addRange(range);
    expect(selection.isCollapsed).toBe(false);

    const popup = screen.getByTestId('popup');
    const viewport = screen.getByTestId('viewport');

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;

    try {
      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }

    expect(selection.rangeCount).toBe(0);
  });

  it('preserves text selection outside the popup when a swipe starts', async () => {
    await renderUpstream(() => (
      <div>
        <span data-testid="outside-text">Outside selection</span>
        <Drawer.Root open>
          <Drawer.Portal>
            <Drawer.Viewport data-testid="viewport">
              <Drawer.Popup data-testid="popup">Drawer</Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      </div>
    ));

    const outsideText = screen.getByTestId('outside-text');
    const textNode = outsideText.firstChild;
    const selection = window.getSelection();
    expect(textNode).not.toBeNull();
    expect(selection).not.toBeNull();
    if (!textNode || !selection) {
      return;
    }

    const range = document.createRange();
    range.setStart(textNode, 0);
    range.setEnd(textNode, 7);
    selection.removeAllRanges();
    selection.addRange(range);

    const popup = screen.getByTestId('popup');
    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;

    try {
      fireEvent.pointerDown(screen.getByTestId('viewport'), {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }

    expect(selection.rangeCount).toBe(1);
    expect(selection.toString()).toBe('Outside');
  });

  it('does not start a mouse drag swipe from an SVG inside scrollable content', async () => {
    await renderUpstream(() => (
      <Drawer.Root open swipeDirection="down">
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup>
              <div data-testid="scroll" style={{ 'overflow-y': 'auto', 'max-height': '40px' }}>
                <svg width={20} height={20}>
                  <rect data-testid="rect" width={20} height={20} />
                </svg>
                <div style={{ height: '120px' }} />
              </div>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const viewport = screen.getByTestId('viewport');
    const scroll = screen.getByTestId('scroll');
    const rect = screen.getByTestId('rect');
    const backdrop = screen.getByTestId('backdrop');

    Object.defineProperty(scroll, 'scrollHeight', { value: 160, configurable: true });
    Object.defineProperty(scroll, 'clientHeight', { value: 40, configurable: true });

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => rect;

    try {
      fireEvent.pointerDown(rect, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        pointerId: 1,
        buttons: 1,
        clientX: 0,
        clientY: 40,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      expect(backdrop).not.toHaveAttribute('data-swiping');
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }
  });

  it('does not start non-touch swipes from Drawer.Content', async () => {
    await renderUpstream(() => (
      <Drawer.Root open>
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport>
            <Drawer.Popup>
              <Drawer.Content>
                <div data-testid="target">Action</div>
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const target = screen.getByTestId('target');
    const backdrop = screen.getByTestId('backdrop');

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => target;

    try {
      fireEvent.pointerDown(target, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      expect(backdrop).not.toHaveAttribute('data-swiping');
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }
  });

  it('keeps damped snap-point styles when a duplicate-coordinate pointermove arrives', async () => {
    await renderUpstream(() => (
      <Drawer.Root open snapPoints={['100px', 1]}>
        <Drawer.Portal>
          <Drawer.Backdrop />
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">Drawer</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const viewport = screen.getByTestId('viewport');
    const popup = screen.getByTestId('popup');

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;

    try {
      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 100,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      // The first move only re-anchors the drag origin.
      fireEvent.pointerMove(viewport, {
        pointerId: 1,
        buttons: 1,
        clientX: 0,
        clientY: 100,
        pointerType: 'mouse',
      });

      // Drag upward past the fully-open edge; the snap-point progress handler replaces the raw
      // frozen transform with square-root-damped movement on every processed move.
      fireEvent.pointerMove(viewport, {
        pointerId: 1,
        buttons: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      expect(popup.style.transform).toBe('');
      const dampedMovementY = popup.style.getPropertyValue('--drawer-swipe-movement-y');
      expect(dampedMovementY).toBe('-10px');

      // A cursor pinned at a screen edge during an off-screen drag produces
      // duplicate-coordinate moves. They must not reinstate the raw frozen transform, which
      // would jump the popup to the undamped position.
      fireEvent.pointerMove(viewport, {
        pointerId: 1,
        buttons: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      expect(popup.style.transform).toBe('');
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe(dampedMovementY);

      // Only vertical directions are enabled, so horizontal jitter while the vertical
      // position is pinned leaves the drag offset unchanged. Such moves must not reinstate
      // the raw frozen transform either.
      fireEvent.pointerMove(viewport, {
        pointerId: 1,
        buttons: 1,
        clientX: 5,
        clientY: 0,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      expect(popup.style.transform).toBe('');
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe(dampedMovementY);
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }
  });

  it('toggles data-swiping on the backdrop while swiping', async () => {
    await renderUpstream(() => (
      <Drawer.Root open>
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">Drawer</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const viewport = screen.getByTestId('viewport');
    const popup = screen.getByTestId('popup');
    const backdrop = screen.getByTestId('backdrop');

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;

    try {
      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 8,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      expect(backdrop).toHaveAttribute('data-swiping', '');

      fireEvent.pointerUp(viewport, {
        pointerId: 1,
        clientX: 0,
        clientY: 8,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      expect(backdrop).not.toHaveAttribute('data-swiping');
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }
  });

  it('cancels pointer drags and ignores compatibility touch pointer cancellation', async () => {
    await renderUpstream(() => (
      <Drawer.Root open>
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">Drawer</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const viewport = screen.getByTestId('viewport');
    const popup = screen.getByTestId('popup');
    const backdrop = screen.getByTestId('backdrop');
    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;

    try {
      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 20,
        pointerType: 'mouse',
      });
      expect(backdrop).toHaveAttribute('data-swiping', '');

      fireEvent.pointerCancel(viewport, {
        pointerId: 1,
        clientX: 0,
        clientY: 20,
        pointerType: 'mouse',
      });
      expect(backdrop).not.toHaveAttribute('data-swiping');

      fireEvent.pointerDown(viewport, { pointerId: 2, pointerType: 'touch' });
      fireEvent.pointerCancel(viewport, { pointerId: 2, pointerType: 'touch' });
      expect(backdrop).not.toHaveAttribute('data-swiping');
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }
  });

  it('ignores touchstart when there is no active touch', async () => {
    await renderUpstream(() => (
      <Drawer.Root open>
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup>Drawer</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    fireEvent.touchStart(screen.getByTestId('viewport'), { touches: [] });
    expect(screen.getByTestId('backdrop')).not.toHaveAttribute('data-swiping');
  });

  it('uses regular horizontal dismissal when snap points are configured', async () => {
    const handleOpenChange = vi.fn();
    await renderUpstream(() => (
      <Drawer.Root
        open
        onOpenChange={handleOpenChange}
        snapPoints={['100px', '200px']}
        swipeDirection="left"
      >
        <Drawer.Portal>
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup
              data-testid="popup"
              ref={(element) => {
                if (element) {
                  Object.defineProperty(element, 'offsetWidth', {
                    configurable: true,
                    value: 200,
                  });
                }
              }}
            >
              Drawer
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const viewport = screen.getByTestId('viewport');
    const popup = screen.getByTestId('popup');
    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;

    try {
      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 180,
        clientY: 10,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 179,
        clientY: 10,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 40,
        clientY: 10,
        pointerType: 'mouse',
      });
      fireEvent.pointerUp(viewport, {
        pointerId: 1,
        clientX: 40,
        clientY: 10,
        pointerType: 'mouse',
      });
      await flushMicrotasks();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }

    expect(handleOpenChange).toHaveBeenCalledWith(false, expect.anything());
  });

  it('does not resolve snap points before the popup has a measurable height', async () => {
    const handleOpenChange = vi.fn();
    await renderUpstream(() => (
      <Drawer.Root
        open
        onOpenChange={handleOpenChange}
        snapPoints={['100px', '200px']}
        swipeDirection="down"
      >
        <Drawer.Portal>
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup
              data-testid="popup"
              ref={(element) => {
                if (element) {
                  Object.defineProperty(element, 'offsetHeight', {
                    configurable: true,
                    value: 0,
                  });
                }
              }}
            >
              Drawer
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const viewport = screen.getByTestId('viewport');
    const popup = screen.getByTestId('popup');
    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;

    try {
      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 1,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 40,
        pointerType: 'mouse',
      });
      fireEvent.pointerUp(viewport, {
        pointerId: 1,
        clientX: 0,
        clientY: 40,
        pointerType: 'mouse',
      });
      await flushMicrotasks();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }

    expect(handleOpenChange).not.toHaveBeenCalled();
  });

  it('falls back to regular dismissal when all snap points are invalid', async () => {
    const handleOpenChange = vi.fn();
    await renderUpstream(() => (
      <Drawer.Root open onOpenChange={handleOpenChange} snapPoints={['50%']}>
        <Drawer.Portal>
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup
              data-testid="popup"
              ref={(element) => {
                if (element) {
                  Object.defineProperty(element, 'offsetHeight', {
                    configurable: true,
                    value: 200,
                  });
                }
              }}
            >
              Drawer
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const viewport = screen.getByTestId('viewport');
    const popup = screen.getByTestId('popup');
    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;

    try {
      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 1,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 140,
        pointerType: 'mouse',
      });
      fireEvent.pointerUp(viewport, {
        pointerId: 1,
        clientX: 0,
        clientY: 140,
        pointerType: 'mouse',
      });
      await flushMicrotasks();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }

    expect(handleOpenChange).toHaveBeenCalledWith(false, expect.anything());
  });

  it('ends swipe drag when the primary mouse button is released mid-gesture', async () => {
    await renderUpstream(() => (
      <Drawer.Root open>
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">Drawer</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const viewport = screen.getByTestId('viewport');
    const popup = screen.getByTestId('popup');
    const backdrop = screen.getByTestId('backdrop');

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;

    try {
      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      fireEvent.pointerMove(viewport, {
        pointerId: 1,
        clientX: 0,
        clientY: 8,
        buttons: 1,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      expect(backdrop).toHaveAttribute('data-swiping', '');

      // Simulate a right-click interruption where the primary button is no longer pressed.
      fireEvent.pointerMove(viewport, {
        pointerId: 1,
        clientX: 0,
        clientY: 12,
        buttons: 2,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      expect(backdrop).not.toHaveAttribute('data-swiping');

      fireEvent.pointerMove(viewport, {
        pointerId: 1,
        clientX: 0,
        clientY: 30,
        buttons: 0,
        pointerType: 'mouse',
      });

      await flushMicrotasks();

      expect(backdrop).not.toHaveAttribute('data-swiping');
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }
  });

  it('ignores swipe input until a popup is mounted', async () => {
    const handleOpenChange = vi.fn();
    await renderUpstream(() => (
      <Drawer.Root open onOpenChange={handleOpenChange}>
        <Drawer.Portal>
          <Drawer.Viewport data-testid="viewport" />
        </Drawer.Portal>
      </Drawer.Root>
    ));

    const viewport = screen.getByTestId('viewport');
    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => viewport;

    try {
      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 100,
        pointerType: 'mouse',
      });
      fireEvent.pointerUp(viewport, {
        pointerId: 1,
        clientX: 0,
        clientY: 100,
        pointerType: 'mouse',
      });
      await flushMicrotasks();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }

    expect(handleOpenChange).not.toHaveBeenCalled();
  });

  it('does not start pointer swipes while a closed drawer remains mounted', async () => {
    const handleOpenChange = vi.fn();
    const originalElementFromPoint = document.elementFromPoint;

    try {
      await renderUpstream(() => (
        <Drawer.Root
          defaultOpen
          onOpenChange={(nextOpen, eventDetails) => {
            handleOpenChange(nextOpen);
            if (!nextOpen) {
              eventDetails.preventUnmountOnClose();
            }
          }}
        >
          <Drawer.Portal>
            <Drawer.Backdrop data-testid="backdrop" />
            <Drawer.Viewport data-testid="viewport">
              <Drawer.Popup data-testid="popup">
                <Drawer.Close>Close</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      ));

      const viewport = screen.getByTestId('viewport');
      const popup = screen.getByTestId('popup');
      document.elementFromPoint = () => popup;

      await act(async () => {
        screen.getByRole('button', { name: 'Close' }).click();
      });
      await waitFor(() => {
        expect(popup).toHaveAttribute('data-closed', '');
      });
      handleOpenChange.mockClear();

      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 100,
        pointerType: 'mouse',
      });

      expect(screen.getByTestId('backdrop')).not.toHaveAttribute('data-swiping');
      expect(handleOpenChange).not.toHaveBeenCalled();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }
  });

  it('publishes and clears swipe progress through Drawer.Provider', async () => {
    await renderUpstream(() => (
      <Drawer.Provider>
        <Drawer.Indent data-testid="indent" />
        <Drawer.Root open>
          <Drawer.Portal>
            <Drawer.Viewport data-testid="viewport">
              <Drawer.Popup
                data-testid="popup"
                ref={(element) => {
                  if (element) {
                    Object.defineProperty(element, 'offsetHeight', {
                      configurable: true,
                      value: 100,
                    });
                  }
                }}
              >
                Drawer
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      </Drawer.Provider>
    ));

    const viewport = screen.getByTestId('viewport');
    const popup = screen.getByTestId('popup');
    const indent = screen.getByTestId('indent');
    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => popup;

    try {
      fireEvent.pointerDown(viewport, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 1,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 40,
        pointerType: 'mouse',
      });
      await flushMicrotasks();
      expect(
        Number.parseFloat(indent.style.getPropertyValue('--drawer-swipe-progress')),
      ).toBeCloseTo(0.39);
      expect(indent.style.getPropertyValue('--drawer-height')).toBe('100px');

      fireEvent.pointerMove(viewport, {
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        pointerType: 'mouse',
      });
      expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0');
      expect(indent.style.getPropertyValue('--drawer-height')).toBe('');
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }
  });
});
