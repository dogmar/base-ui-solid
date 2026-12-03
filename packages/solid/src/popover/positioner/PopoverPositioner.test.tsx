import {
  renderWithProps,
  act,
  isJSDOM,
  waitSingleFrame,
  captureRenderError,
  createRenderer,
  positionerConformanceTests,
  describeConformance,
} from '#test-utils';
import { createSignal, flush } from 'solid-js';
import { DirectionProvider } from '@base-ui/solid/direction-provider';
import { Tooltip } from '@base-ui/solid/tooltip';
import { waitFor, render, screen } from '@solidjs/testing-library';

import { describe, expect, it, vi } from 'vitest';

import { Popover } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Popover.Positioner />', () => {
  it('throws a descriptive error when rendered outside <Popover.Root>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(await captureRenderError(() => <Popover.Positioner />)).toThrow(
        'Base UI: PopoverRootContext is missing. Popover parts must be placed within <Popover.Root>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('throws a descriptive error when rendered outside <Popover.Portal>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(
        await captureRenderError(() => (
          <Popover.Root open>
            <Popover.Positioner />
          </Popover.Root>
        )),
      ).toThrow('Base UI: <Popover.Portal> is missing.');
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('applies side and align data attributes reflecting the configured placement', async () => {
    render(() => (
      <Popover.Root open>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner data-testid="positioner" side="bottom" align="start">
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('data-open');
    expect(positioner).toHaveAttribute('data-side', 'bottom');
    expect(positioner).toHaveAttribute('data-align', 'start');
    expect(positioner).toHaveAttribute('role', 'presentation');
  });

  it('is hidden while the popover is closed and kept mounted', async () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal keepMounted>
          <Popover.Positioner data-testid="positioner">
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('hidden');
    expect(positioner).toHaveAttribute('data-closed');
    expect((positioner as HTMLElement).style.pointerEvents).toBe('none');
  });

  describeConformance(
    (props) => <Popover.Positioner {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Popover.Root open>
            <Popover.Trigger>Trigger</Popover.Trigger>
            <Popover.Portal>{node()}</Popover.Portal>
          </Popover.Root>
        ));
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();

  const popupWidth = 52;

  const popupHeight = 24;

  const anchorWidth = 72;

  const anchorHeight = 36;

  const triggerStyle = { width: `${anchorWidth}px`, height: `${anchorHeight}px` };

  const popupStyle = { width: `${popupWidth}px`, height: `${popupHeight}px` };

  it.skipIf(isJSDOM)('remains anchored if keepMounted=false', async () => {
    function App(props: { top: number }) {
      return (
        <Popover.Root open>
          <Trigger
            style={{ width: '100px', height: '100px', position: 'relative', top: `${props.top}px` }}
          >
            Trigger
          </Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner">
              <Popover.Popup style={{ width: '100px', height: '100px' }}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, App, { top: 0 });
    const positioner = screen.getByTestId('positioner');

    const initial = { x: 5, y: 100 };
    const final = { x: 5, y: 200 };

    expect(positioner.getBoundingClientRect()).toMatchObject(initial);

    await setProps({ top: 100 });

    await waitFor(() => {
      expect(positioner.getBoundingClientRect()).not.toMatchObject(initial);
    });

    expect(positioner.getBoundingClientRect()).toMatchObject(final);
  });

  it.skipIf(isJSDOM)('remains anchored if keepMounted=true', async () => {
    function App(props: { top: number }) {
      return (
        <Popover.Root open>
          <Trigger
            style={{ width: '100px', height: '100px', position: 'relative', top: `${props.top}px` }}
          >
            Trigger
          </Trigger>
          <Popover.Portal keepMounted>
            <Popover.Positioner data-testid="positioner">
              <Popover.Popup style={{ width: '100px', height: '100px' }}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, App, { top: 0 });
    const positioner = screen.getByTestId('positioner');

    const initial = { x: 5, y: 100 };
    const final = { x: 5, y: 200 };

    expect(positioner.getBoundingClientRect()).toMatchObject(initial);

    await setProps({ top: 100 });

    await waitFor(() => {
      expect(positioner.getBoundingClientRect()).not.toMatchObject(initial);
    });

    expect(positioner.getBoundingClientRect()).toMatchObject(final);
  });

  it.skipIf(isJSDOM)('does not follow the anchor when its ancestor scrolls', async () => {
    await renderUpstream(() => (
      <div data-testid="scroller" style={{ height: '72px', overflow: 'auto' }}>
        <div style={{ height: '200px' }}>
          <Popover.Root open>
            <Trigger data-testid="trigger" style={triggerStyle}>
              Trigger
            </Trigger>
            <Popover.Portal>
              <Popover.Positioner data-testid="positioner" disableAnchorTracking>
                <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      </div>
    ));

    const scroller = screen.getByTestId('scroller');
    const trigger = screen.getByTestId('trigger');
    const positioner = screen.getByTestId('positioner');
    const initialTriggerY = trigger.getBoundingClientRect().y;
    const initialPositionerY = positioner.getBoundingClientRect().y;

    await act(async () => {
      scroller.scrollTop = 20;
      await waitSingleFrame();
      await waitSingleFrame();
    });

    expect(trigger.getBoundingClientRect().y).toBe(initialTriggerY - 20);
    expect(positioner.getBoundingClientRect().y).toBe(initialPositionerY);
  });

  it.skipIf(isJSDOM)('observes a custom anchor for keepMounted auto-updates', async () => {
    const originalResizeObserver = window.ResizeObserver;
    const observedElements: Element[] = [];

    class TestResizeObserver {
      observe(element: Element) {
        observedElements.push(element);
      }

      unobserve() {}

      disconnect() {}
    }

    window.ResizeObserver = TestResizeObserver as typeof ResizeObserver;

    function App() {
      const [anchor, setAnchor] = createSignal<HTMLElement | null>(null);
      return (
        <Popover.Root open>
          <Trigger data-testid="trigger" style={{ width: '100px', height: '100px' }}>
            Trigger
          </Trigger>
          <div
            ref={setAnchor}
            data-testid="custom-anchor"
            style={{ width: '50px', height: '50px', position: 'relative' }}
          >
            Anchor
          </div>
          <Popover.Portal keepMounted>
            <Popover.Positioner data-testid="positioner" anchor={anchor()}>
              <Popover.Popup style={{ width: '100px', height: '100px' }}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      );
    }

    try {
      await renderUpstream(() => <App />);
      const anchor = screen.getByTestId('custom-anchor');

      await waitFor(() => {
        expect(observedElements).toContain(anchor);
      });
    } finally {
      window.ResizeObserver = originalResizeObserver;
    }
  });

  it.skipIf(isJSDOM)(
    'remains anchored to the trigger when closing from a tooltip trigger close',
    async () => {
      const testPopover = Popover.createHandle();

      function App() {
        const [open, setOpen] = createSignal(true);

        return (
          <>
            <Popover.Trigger
              handle={testPopover}
              id="trigger-1"
              style={{ width: '100px', height: '100px' }}
            >
              Trigger
            </Popover.Trigger>
            <Popover.Root
              handle={testPopover}
              open={open()}
              triggerId="trigger-1"
              onOpenChange={(nextOpen, eventDetails) => {
                if (!nextOpen) {
                  eventDetails.preventUnmountOnClose();
                }
                setOpen(nextOpen);
              }}
            >
              <Popover.Portal>
                <Popover.Positioner data-testid="positioner">
                  <Popover.Popup data-testid="popup" style={{ width: '160px', height: '120px' }}>
                    <Popover.Close
                      render={(popoverCloseProps) => (
                        <Tooltip.Root>
                          <Tooltip.Trigger {...(popoverCloseProps as Tooltip.Trigger.Props)}>
                            Close
                          </Tooltip.Trigger>
                          <Tooltip.Portal>
                            <Tooltip.Positioner>
                              <Tooltip.Popup>Tooltip</Tooltip.Popup>
                            </Tooltip.Positioner>
                          </Tooltip.Portal>
                        </Tooltip.Root>
                      )}
                    />
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </>
        );
      }

      const { user } = await renderUpstream(() => <App />);
      const positioner = screen.getByTestId('positioner');
      const initialRect = positioner.getBoundingClientRect();

      await user.click(screen.getByRole('button', { name: 'Close' }));
      await act(async () => {
        await waitSingleFrame();
        await waitSingleFrame();
      });

      await waitFor(() => {
        expect(screen.getByTestId('popup')).toHaveAttribute('data-ending-style');
      });

      const closingRect = positioner.getBoundingClientRect();
      expect(Math.abs(closingRect.x - initialRect.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(closingRect.y - initialRect.y)).toBeLessThanOrEqual(1);
    },
  );

  describe.skipIf(isJSDOM)('transform origin', () => {
    function getTransformOrigin() {
      return screen.getByTestId('positioner').style.getPropertyValue('--transform-origin');
    }

    it('points to the anchor center for center alignment', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, margin: '50px' }}>Trigger</Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner">
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      expect(getTransformOrigin()).toBe(`${popupWidth / 2}px 0px`);
    });

    it('points to the popup start edge for start alignment', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, margin: '50px' }}>Trigger</Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" align="start">
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      expect(getTransformOrigin()).toBe('0% 0px');
    });

    it('points to the popup logical start edge for start alignment in RTL', async () => {
      await renderUpstream(() => (
        <div dir="rtl">
          <DirectionProvider direction="rtl">
            <Popover.Root open>
              <Trigger style={{ ...triggerStyle, margin: '50px' }}>Trigger</Trigger>
              <Popover.Portal>
                <Popover.Positioner data-testid="positioner" align="start" dir="rtl">
                  <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </DirectionProvider>
        </div>
      ));

      expect(getTransformOrigin()).toBe('100% 0px');
    });

    it('uses the floating element direction for RTL alignment', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, margin: '50px' }}>Trigger</Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" align="start" dir="rtl">
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      expect(getTransformOrigin()).toBe('100% 0px');
    });

    it('points to the popup end edge for end alignment', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, margin: '50px' }}>Trigger</Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" align="end">
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      expect(getTransformOrigin()).toBe('100% 0px');
    });

    it('points to the popup logical end edge for end alignment in RTL', async () => {
      await renderUpstream(() => (
        <div dir="rtl">
          <DirectionProvider direction="rtl">
            <Popover.Root open>
              <Trigger style={{ ...triggerStyle, margin: '50px' }}>Trigger</Trigger>
              <Popover.Portal>
                <Popover.Positioner data-testid="positioner" align="end" dir="rtl">
                  <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </DirectionProvider>
        </div>
      ));

      expect(getTransformOrigin()).toBe('0% 0px');
    });

    it('places the side coordinate first for horizontal sides', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, margin: '50px' }}>Trigger</Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" side="right" align="start">
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      expect(getTransformOrigin()).toBe('0px 0%');
    });

    it('points to the popup end edge for horizontal end alignment', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, position: 'fixed', left: '200px', top: '50px' }}>
            Trigger
          </Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" side="left" align="end" sideOffset={7}>
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      expect(getTransformOrigin()).toBe('calc(100% + 7px) 100%');
    });

    it('accounts for sideOffset', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, margin: '50px' }}>Trigger</Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" align="start" sideOffset={7}>
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      expect(getTransformOrigin()).toBe('0% -7px');
    });

    it('accounts for sideOffset on top side', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, position: 'fixed', left: '50px', top: '200px' }}>
            Trigger
          </Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" align="start" side="top" sideOffset={7}>
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      expect(getTransformOrigin()).toBe('0% calc(100% + 7px)');
    });

    it('keeps the popup start edge as the origin with alignOffset', async () => {
      const alignOffset = 7;
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, margin: '50px' }}>Trigger</Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" align="start" alignOffset={alignOffset}>
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      const trigger = screen.getByText('Trigger');
      const positioner = screen.getByTestId('positioner');
      const anchorRect = trigger.getBoundingClientRect();
      const positionerRect = positioner.getBoundingClientRect();

      expect(positionerRect.left - anchorRect.left).toBe(alignOffset);
      expect(getTransformOrigin()).toBe('0% 0px');
    });

    it('does not let the virtual arrow displace the popup on a narrow anchor', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger
            style={{ width: '2px', height: '20px', position: 'fixed', left: '50px', top: '50px' }}
          >
            Trigger
          </Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" align="start" arrowPadding={20}>
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      const trigger = screen.getByText('Trigger');
      const positioner = screen.getByTestId('positioner');

      // The arrow padding must not move a popup that has no arrow to keep off its corners.
      expect(positioner.getBoundingClientRect().left).toBe(trigger.getBoundingClientRect().left);
      expect(getTransformOrigin()).toBe('0% 0px');
    });

    it('points to the flipped edge when the alignment flips', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, position: 'fixed', top: '50px', right: '4px' }}>
            Trigger
          </Trigger>
          <Popover.Portal>
            <Popover.Positioner
              data-testid="positioner"
              align="start"
              collisionAvoidance={{ align: 'flip' }}
            >
              <Popover.Popup style={{ ...popupStyle, width: '240px' }}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      const positioner = screen.getByTestId('positioner');

      expect(positioner.getAttribute('data-align')).toBe('end');
      expect(getTransformOrigin()).toBe('100% 0px');
    });

    it('keeps the popup start edge as the origin for a 1px cross-axis shift', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger
            style={{
              ...triggerStyle,
              position: 'fixed',
              left: `calc(100vw - ${popupWidth - 1}px)`,
              top: '50px',
            }}
          >
            Trigger
          </Trigger>
          <Popover.Portal>
            <Popover.Positioner
              data-testid="positioner"
              align="start"
              collisionAvoidance={{ align: 'shift' }}
              collisionPadding={0}
            >
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      const trigger = screen.getByText('Trigger');
      const positioner = screen.getByTestId('positioner');
      const anchorRect = trigger.getBoundingClientRect();
      const positionerRect = positioner.getBoundingClientRect();

      expect(Math.round(positionerRect.left - anchorRect.left)).toBe(-1);
      expect(getTransformOrigin()).toBe('0% 0px');
    });

    it('points to the anchor center when start alignment is shifted on the cross axis', async () => {
      const shiftedPopupWidth = 240;
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, position: 'fixed', top: '50px', right: '10px' }}>
            Trigger
          </Trigger>
          <Popover.Portal>
            <Popover.Positioner
              data-testid="positioner"
              align="start"
              collisionAvoidance={{ align: 'shift' }}
            >
              <Popover.Popup style={{ ...popupStyle, width: `${shiftedPopupWidth}px` }}>
                Popup
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      const trigger = screen.getByText('Trigger');
      const positioner = screen.getByTestId('positioner');
      const anchorRect = trigger.getBoundingClientRect();
      const positionerRect = positioner.getBoundingClientRect();

      expect(positionerRect.left).toBeLessThan(anchorRect.left);
      expect(getTransformOrigin()).toBe(
        `${anchorRect.x + anchorWidth / 2 - positionerRect.x}px 0px`,
      );
    });

    it('points to the anchor center when end alignment is shifted on the cross axis', async () => {
      const shiftedPopupWidth = 240;
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, position: 'fixed', left: '10px', top: '50px' }}>
            Trigger
          </Trigger>
          <Popover.Portal>
            <Popover.Positioner
              data-testid="positioner"
              align="end"
              collisionAvoidance={{ align: 'shift' }}
            >
              <Popover.Popup style={{ ...popupStyle, width: `${shiftedPopupWidth}px` }}>
                Popup
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      const trigger = screen.getByText('Trigger');
      const positioner = screen.getByTestId('positioner');
      const anchorRect = trigger.getBoundingClientRect();
      const positionerRect = positioner.getBoundingClientRect();

      expect(positionerRect.right).toBeGreaterThan(anchorRect.right);
      expect(getTransformOrigin()).toBe(
        `${anchorRect.x + anchorWidth / 2 - positionerRect.x}px 0px`,
      );
    });

    it('points to the anchor center when horizontal alignment is shifted on the cross axis', async () => {
      const shiftedPopupHeight = 120;
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, position: 'fixed', left: '50px', bottom: '10px' }}>
            Trigger
          </Trigger>
          <Popover.Portal>
            <Popover.Positioner
              data-testid="positioner"
              side="right"
              align="start"
              collisionAvoidance={{ align: 'shift' }}
            >
              <Popover.Popup style={{ ...popupStyle, height: `${shiftedPopupHeight}px` }}>
                Popup
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      const trigger = screen.getByText('Trigger');
      const positioner = screen.getByTestId('positioner');
      const anchorRect = trigger.getBoundingClientRect();
      const positionerRect = positioner.getBoundingClientRect();

      expect(positionerRect.top).toBeLessThan(anchorRect.top);
      expect(getTransformOrigin()).toBe(
        `0px ${anchorRect.y + anchorHeight / 2 - positionerRect.y}px`,
      );
    });

    it('points to the arrow when present regardless of alignment', async () => {
      const arrowSize = 10;
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, margin: '50px' }}>Trigger</Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" align="start">
              <Popover.Popup style={popupStyle}>
                <Popover.Arrow style={{ width: `${arrowSize}px`, height: `${arrowSize}px` }} />
                Popup
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      // With start alignment the anchor's center sits half an anchor width into the popup.
      expect(getTransformOrigin()).toBe(`${anchorWidth / 2}px 0px`);
    });

    it('points to the anchor center when the popup is shifted to overlap the anchor', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Trigger style={{ ...triggerStyle, position: 'fixed', left: '50px', bottom: '10px' }}>
            Trigger
          </Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="positioner" collisionAvoidance={{ side: 'shift' }}>
              <Popover.Popup style={popupStyle}>Popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      const trigger = screen.getByText('Trigger');
      const positioner = screen.getByTestId('positioner');
      const anchorRect = trigger.getBoundingClientRect();
      const positionerRect = positioner.getBoundingClientRect();

      expect(positionerRect.top).toBeLessThan(anchorRect.bottom);
      expect(getTransformOrigin()).toBe(
        `${popupWidth / 2}px ${anchorRect.y + anchorHeight / 2 - positionerRect.y}px`,
      );
    });
  });
});

positionerConformanceTests({
  render: createRenderer().render,
  viewport: true,
  defaultCollisionAvoidance: 'popup',
  createComponent: (props) => (
    <Popover.Root {...props.root}>
      <Popover.Trigger {...props.trigger} render="div" nativeButton={false}>
        Trigger
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner {...props.positioner}>
          <Popover.Popup {...props.popup}>
            {props.viewport ? <Popover.Viewport>Popup</Popover.Viewport> : 'Popup'}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  ),
});

function Trigger(props: Pick<Popover.Trigger.Props, 'style' | 'children'>) {
  return <Popover.Trigger {...props} render="div" nativeButton={false} />;
}
