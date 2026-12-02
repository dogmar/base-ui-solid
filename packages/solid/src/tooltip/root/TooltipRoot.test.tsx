/* eslint-disable react/jsx-fragments */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRenderEffect, createSignal, flush, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { isJSDOM } from '#test-utils';
import { Tooltip } from '..';
import type { TooltipRoot } from './TooltipRoot';
import type { TooltipTrigger } from '../trigger/TooltipTrigger';
import { OPEN_DELAY } from '../utils/constants';
import { REASONS } from '../../internals/reasons';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

async function tick(ms: number) {
  vi.advanceTimersByTime(ms);
  await settle();
}

interface TestTooltipProps {
  rootProps?: TooltipRoot.Props | undefined;
  triggerProps?: TooltipTrigger.Props | undefined;
}

function ContainedTriggerTooltip(props: TestTooltipProps): JSX.Element {
  return (
    <Tooltip.Root {...(props.rootProps ?? {})}>
      <Tooltip.Trigger data-testid="trigger" {...(props.triggerProps ?? {})}>
        Toggle
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner data-testid="positioner">
          <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function DetachedTriggerTooltip(props: TestTooltipProps): JSX.Element {
  const tooltipHandle = Tooltip.createHandle();

  return (
    <>
      <Tooltip.Trigger data-testid="trigger" handle={tooltipHandle} {...(props.triggerProps ?? {})}>
        Toggle
      </Tooltip.Trigger>
      <Tooltip.Root handle={tooltipHandle} {...(props.rootProps ?? {})}>
        <Tooltip.Portal>
          <Tooltip.Positioner data-testid="positioner">
            <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    </>
  );
}

function MultipleDetachedTriggersTooltip(props: TestTooltipProps): JSX.Element {
  const tooltipHandle = Tooltip.createHandle();

  return (
    <>
      <Tooltip.Trigger data-testid="trigger" handle={tooltipHandle} {...(props.triggerProps ?? {})}>
        Toggle
      </Tooltip.Trigger>
      <Tooltip.Trigger data-testid="trigger-2" handle={tooltipHandle}>
        Toggle another
      </Tooltip.Trigger>
      <Tooltip.Root handle={tooltipHandle} {...(props.rootProps ?? {})}>
        <Tooltip.Portal>
          <Tooltip.Positioner data-testid="positioner">
            <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    </>
  );
}

function hoverTrigger(trigger: Element) {
  fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
  fireEvent.mouseEnter(trigger);
  fireEvent.mouseMove(trigger);
}

describe.skipIf(!isJSDOM)('<Tooltip.Root />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe.each([
    ['contained triggers', ContainedTriggerTooltip],
    ['detached triggers', DetachedTriggerTooltip],
    ['multiple detached triggers', MultipleDetachedTriggersTooltip],
  ] as Array<[string, (props: TestTooltipProps) => JSX.Element]>)(
    'when using %s',
    (_name, TestTooltip) => {
      describe('uncontrolled open', () => {
        it('should open when the trigger is hovered', async () => {
          render(() => <TestTooltip />);
          await settle();

          const trigger = screen.getByTestId('trigger');

          hoverTrigger(trigger);

          await tick(OPEN_DELAY);

          expect(screen.queryByText('Content')).not.toBe(null);
        });

        it('should close when the trigger is unhovered', async () => {
          render(() => <TestTooltip />);
          await settle();

          const trigger = screen.getByTestId('trigger');

          hoverTrigger(trigger);

          await tick(OPEN_DELAY);

          expect(screen.queryByText('Content')).not.toBe(null);

          fireEvent.mouseLeave(trigger);

          await settle();
          expect(screen.queryByText('Content')).toBe(null);
        });

        it('should close when the trigger is blurred', async () => {
          render(() => <TestTooltip />);
          await settle();

          const trigger = screen.getByTestId('trigger') as HTMLElement;

          trigger.focus();
          await tick(OPEN_DELAY);

          trigger.blur();
          await tick(OPEN_DELAY);

          expect(screen.queryByText('Content')).toBe(null);
        });
      });

      describe('controlled open', () => {
        it('should call onOpenChange when the open state changes', async () => {
          const handleChange = vi.fn();

          function App() {
            const [open, setOpen] = createSignal(false, { ownedWrite: true });

            return (
              <TestTooltip
                rootProps={{
                  get open() {
                    return open();
                  },
                  onOpenChange: (nextOpen) => {
                    handleChange(open());
                    setOpen(nextOpen);
                  },
                }}
              />
            );
          }

          render(() => <App />);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);

          const trigger = screen.getByTestId('trigger');

          fireEvent.mouseEnter(trigger);
          fireEvent.mouseMove(trigger);

          await tick(OPEN_DELAY);

          expect(screen.queryByText('Content')).not.toBe(null);

          fireEvent.mouseLeave(trigger);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
          expect(handleChange.mock.calls.length).toBe(2);
          expect(handleChange.mock.calls[0][0]).toBe(false);
          expect(handleChange.mock.calls[1][0]).toBe(true);
        });

        it('should not call onOpenChange when the open state does not change', async () => {
          const handleChange = vi.fn();

          function App() {
            const [open, setOpen] = createSignal(false, { ownedWrite: true });

            return (
              <TestTooltip
                rootProps={{
                  get open() {
                    return open();
                  },
                  onOpenChange: (nextOpen) => {
                    handleChange(open());
                    setOpen(nextOpen);
                  },
                }}
              />
            );
          }

          render(() => <App />);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);

          const trigger = screen.getByTestId('trigger');

          fireEvent.mouseEnter(trigger);
          fireEvent.mouseMove(trigger);

          await tick(OPEN_DELAY);

          expect(screen.queryByText('Content')).not.toBe(null);
          expect(handleChange.mock.calls.length).toBe(1);
          expect(handleChange.mock.calls[0][0]).toBe(false);
        });
      });

      describe('prop: defaultOpen', () => {
        it('should open when the component is rendered', async () => {
          render(() => <TestTooltip rootProps={{ defaultOpen: true }} />);
          await settle();

          expect(screen.queryByText('Content')).not.toBe(null);
        });

        it('should not open when the component is rendered and open is controlled', async () => {
          render(() => <TestTooltip rootProps={{ defaultOpen: true, open: false }} />);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
        });

        it('should not close when the component is rendered and open is controlled', async () => {
          render(() => <TestTooltip rootProps={{ defaultOpen: true, open: true }} />);
          await settle();

          expect(screen.queryByText('Content')).not.toBe(null);
        });

        it('should remain uncontrolled', async () => {
          render(() => <TestTooltip rootProps={{ defaultOpen: true }} />);
          await settle();

          expect(screen.queryByText('Content')).not.toBe(null);

          const trigger = screen.getByTestId('trigger');

          // The React test fires only `mouseleave`; the Solid hover port needs the
          // pointer to have been established as mouse-like first for the
          // safe-polygon close to run in jsdom.
          fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
          fireEvent.mouseEnter(trigger);
          fireEvent.mouseMove(trigger);
          fireEvent.mouseLeave(trigger);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
        });
      });

      describe('prop: delay', () => {
        it('should open after rest delay', async () => {
          render(() => <TestTooltip triggerProps={{ delay: 100 }} />);
          await settle();

          const trigger = screen.getByTestId('trigger');

          fireEvent.mouseEnter(trigger);
          fireEvent.mouseMove(trigger);

          await settle();

          expect(screen.queryByText('Content')).toBe(null);

          await tick(100);

          expect(screen.queryByText('Content')).not.toBe(null);
        });
      });

      describe('prop: closeDelay', () => {
        it('should close after delay', async () => {
          render(() => <TestTooltip triggerProps={{ closeDelay: 100 }} />);
          await settle();

          const trigger = screen.getByTestId('trigger');

          fireEvent.mouseEnter(trigger);
          fireEvent.mouseMove(trigger);

          await tick(OPEN_DELAY);

          expect(screen.queryByText('Content')).not.toBe(null);

          fireEvent.mouseLeave(trigger);
          await settle();

          expect(screen.queryByText('Content')).not.toBe(null);

          await tick(100);

          expect(screen.queryByText('Content')).toBe(null);
        });
      });

      describe('preventUnmountOnClose()', () => {
        it('does not prevent unmounting on later closes', async () => {
          let preventNextClose = true;
          render(() => (
            <TestTooltip
              rootProps={{
                onOpenChange: (open, details) => {
                  if (!open && preventNextClose) {
                    preventNextClose = false;
                    details.preventUnmountOnClose();
                  }
                },
              }}
              triggerProps={{
                delay: 0,
                closeDelay: 0,
              }}
            />
          ));
          await settle();

          const trigger = screen.getByTestId('trigger');

          hoverTrigger(trigger);
          await tick(0);

          expect(screen.queryByTestId('positioner')).not.toBe(null);

          fireEvent.mouseLeave(trigger);
          await tick(0);

          // The first close is prevented from unmounting.
          expect(screen.queryByTestId('positioner')).not.toBe(null);

          fireEvent.mouseEnter(trigger);
          fireEvent.mouseMove(trigger);
          await tick(0);

          expect(trigger).toHaveAttribute('data-popup-open');

          fireEvent.mouseLeave(trigger);
          await tick(0);

          expect(screen.queryByTestId('positioner')).toBe(null);
        });
      });

      describe('prop: actionsRef', () => {
        it('unmounts the tooltip when the `unmount` method is called', async () => {
          const actionsRef: { current: TooltipRoot.Actions | null } = { current: null };

          render(() => (
            <TestTooltip
              rootProps={{
                actionsRef,
                onOpenChange: (open, details) => {
                  details.preventUnmountOnClose();
                },
              }}
              triggerProps={{ delay: 0, closeDelay: 0 }}
            />
          ));
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await tick(0);

          expect(screen.queryByTestId('positioner')).not.toBe(null);

          fireEvent.mouseLeave(trigger);
          await tick(0);

          expect(screen.queryByTestId('positioner')).not.toBe(null);

          actionsRef.current?.unmount();
          await settle();

          expect(screen.queryByTestId('positioner')).toBe(null);
        });

        it('closes the tooltip when the `close` method is called', async () => {
          const onOpenChange = vi.fn();
          const actionsRef: { current: TooltipRoot.Actions | null } = { current: null };

          render(() => (
            <TestTooltip rootProps={{ actionsRef, onOpenChange }} triggerProps={{ delay: 0 }} />
          ));
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await tick(0);

          expect(screen.queryByText('Content')).not.toBe(null);

          actionsRef.current?.close();
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
          expect(onOpenChange).toHaveBeenLastCalledWith(
            false,
            expect.objectContaining({ reason: REASONS.imperativeAction }),
          );
        });
      });

      describe('prop: disabled', () => {
        it('should not open when disabled', async () => {
          render(() => <TestTooltip rootProps={{ disabled: true }} triggerProps={{ delay: 0 }} />);
          await settle();

          const trigger = screen.getByTestId('trigger') as HTMLElement;

          hoverTrigger(trigger);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);

          trigger.focus();
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
        });

        it('should not open on focus when the trigger is disabled', async () => {
          render(() => <TestTooltip triggerProps={{ disabled: true, delay: 0 }} />);
          await settle();

          const trigger = screen.getByTestId('trigger') as HTMLElement;

          trigger.focus();
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
        });

        it('should close if open when becoming disabled', async () => {
          function App() {
            const [disabled, setDisabled] = createSignal(false, { ownedWrite: true });
            return (
              <div>
                <TestTooltip
                  rootProps={{
                    defaultOpen: true,
                    get disabled() {
                      return disabled();
                    },
                  }}
                  triggerProps={{ delay: 0 }}
                />
                <button
                  data-testid="disabled"
                  onClick={() => {
                    setDisabled(true);
                  }}
                />
              </div>
            );
          }

          render(() => <App />);
          await settle();

          expect(screen.queryByText('Content')).not.toBe(null);

          const disabledButton = screen.getByTestId('disabled');
          fireEvent.click(disabledButton);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
        });

        it('does not throw error when combined with defaultOpen', async () => {
          render(() => <TestTooltip rootProps={{ defaultOpen: true, disabled: true }} />);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
        });

        it('marks the trigger as disabled when the root is disabled', async () => {
          render(() => <TestTooltip rootProps={{ disabled: true }} />);
          await settle();

          expect(screen.getByTestId('trigger')).toHaveAttribute('data-trigger-disabled');
        });

        it('keeps the tooltip disabled when the root is disabled and the trigger opts back in', async () => {
          const onOpenChange = vi.fn();
          render(() => (
            <TestTooltip
              rootProps={{ disabled: true, onOpenChange }}
              triggerProps={{ disabled: false, delay: 0 }}
            />
          ));
          await settle();

          const trigger = screen.getByTestId('trigger');

          expect(trigger).toHaveAttribute('data-trigger-disabled');

          hoverTrigger(trigger);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
          expect(onOpenChange).not.toHaveBeenCalled();
        });
      });

      describe('prop: disableHoverablePopup', () => {
        it('applies pointer-events: none to the positioner when `disableHoverablePopup = true`', async () => {
          render(() => (
            <TestTooltip rootProps={{ disableHoverablePopup: true }} triggerProps={{ delay: 0 }} />
          ));
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await tick(0);

          expect((screen.getByTestId('positioner') as HTMLElement).style.pointerEvents).toBe(
            'none',
          );
        });

        it('does not apply pointer-events: none to the positioner when `disableHoverablePopup = false`', async () => {
          render(() => (
            <TestTooltip rootProps={{ disableHoverablePopup: false }} triggerProps={{ delay: 0 }} />
          ));
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await tick(0);

          expect((screen.getByTestId('positioner') as HTMLElement).style.pointerEvents).toBe('');
        });
      });

      describe('prop: trackCursorAxis', () => {
        it('makes the positioner inert when tracking both axes', async () => {
          render(() => (
            <TestTooltip rootProps={{ trackCursorAxis: 'both' }} triggerProps={{ delay: 0 }} />
          ));
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await tick(0);

          expect((screen.getByTestId('positioner') as HTMLElement).style.pointerEvents).toBe(
            'none',
          );
        });

        it('keeps the positioner hoverable when tracking a single axis', async () => {
          render(() => (
            <TestTooltip rootProps={{ trackCursorAxis: 'x' }} triggerProps={{ delay: 0 }} />
          ));
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await tick(0);

          expect((screen.getByTestId('positioner') as HTMLElement).style.pointerEvents).toBe('');
        });
      });

      describe('BaseUIChangeEventDetails', () => {
        it('onOpenChange cancel() prevents opening while uncontrolled', async () => {
          render(() => (
            <TestTooltip
              rootProps={{
                onOpenChange: (nextOpen, eventDetails) => {
                  if (nextOpen) {
                    eventDetails.cancel();
                  }
                },
              }}
              triggerProps={{ delay: 0 }}
            />
          ));
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
        });

        it('allowPropagation() prevents stopPropagation on Escape while still closing', async () => {
          const stopPropagationSpy = vi.spyOn(Event.prototype as any, 'stopPropagation');

          render(() => (
            <TestTooltip
              rootProps={{
                defaultOpen: true,
                onOpenChange: (nextOpen, eventDetails) => {
                  if (!nextOpen && eventDetails.reason === REASONS.escapeKey) {
                    eventDetails.allowPropagation();
                  }
                },
              }}
              triggerProps={{ delay: 0 }}
            />
          ));
          await settle();

          expect(screen.queryByText('Content')).not.toBe(null);

          fireEvent.keyDown(document.body, { key: 'Escape' });
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
          expect(stopPropagationSpy).toHaveBeenCalledTimes(0);
          stopPropagationSpy.mockRestore();
        });
      });

      describe('dismissal', () => {
        it('should close when Escape is pressed', async () => {
          const onOpenChange = vi.fn();
          render(() => (
            <TestTooltip
              rootProps={{ defaultOpen: true, onOpenChange }}
              triggerProps={{ delay: 0 }}
            />
          ));
          await settle();

          expect(screen.queryByText('Content')).not.toBe(null);

          fireEvent.keyDown(document.body, { key: 'Escape' });
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
          expect(onOpenChange).toHaveBeenCalledWith(
            false,
            expect.objectContaining({ reason: REASONS.escapeKey }),
          );
        });

        it('should not open when the trigger was clicked before delay duration', async () => {
          render(() => <TestTooltip />);
          await settle();

          const trigger = screen.getByTestId('trigger');

          hoverTrigger(trigger);

          await tick(OPEN_DELAY / 2);

          fireEvent.click(trigger);

          await tick(OPEN_DELAY / 2);

          expect(screen.queryByText('Content')).toBe(null);
        });

        it('should not open when the trigger receives pointerdown before delay duration', async () => {
          render(() => <TestTooltip />);
          await settle();

          const trigger = screen.getByTestId('trigger');

          fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
          fireEvent.mouseEnter(trigger);
          fireEvent.mouseMove(trigger);

          await tick(OPEN_DELAY / 2);

          fireEvent.pointerDown(trigger, { pointerType: 'mouse' });

          await tick(OPEN_DELAY / 2);

          expect(screen.queryByText('Content')).toBe(null);
        });

        it('should open when the trigger was clicked before delay duration and closeOnClick is false', async () => {
          render(() => <TestTooltip triggerProps={{ closeOnClick: false }} />);
          await settle();

          const trigger = screen.getByTestId('trigger');

          hoverTrigger(trigger);

          await tick(OPEN_DELAY / 2);

          fireEvent.click(trigger);

          await tick(OPEN_DELAY / 2);

          expect(screen.queryByText('Content')).not.toBe(null);
        });

        it('should close when the trigger is clicked after delay duration', async () => {
          render(() => <TestTooltip />);
          await settle();

          const trigger = screen.getByTestId('trigger');

          hoverTrigger(trigger);

          await tick(OPEN_DELAY);

          expect(screen.queryByText('Content')).not.toBe(null);

          fireEvent.click(trigger);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);
        });

        it('should not close when the trigger is clicked after delay duration and closeOnClick is false', async () => {
          render(() => <TestTooltip triggerProps={{ closeOnClick: false }} />);
          await settle();

          const trigger = screen.getByTestId('trigger');

          hoverTrigger(trigger);

          await tick(OPEN_DELAY);

          expect(screen.queryByText('Content')).not.toBe(null);

          fireEvent.click(trigger);
          await settle();

          expect(screen.queryByText('Content')).not.toBe(null);
        });

        it('reopens on hover after the trigger is clicked closed', async () => {
          render(() => <TestTooltip triggerProps={{ delay: 100 }} />);
          await settle();

          const trigger = screen.getByTestId('trigger');

          hoverTrigger(trigger);

          await tick(100);

          expect(screen.queryByText('Content')).not.toBe(null);

          fireEvent.click(trigger);
          await settle();

          expect(screen.queryByText('Content')).toBe(null);

          // Re-enter with mouse events only. A fresh pointerenter can be missed
          // after the click-driven close, but hover should still work.
          fireEvent.mouseEnter(trigger);
          fireEvent.mouseMove(trigger);

          await tick(100);

          expect(screen.queryByText('Content')).not.toBe(null);
        });
      });

      describe('transition status data attributes', () => {
        it('applies data-starting-style on open with animations enabled', async () => {
          (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = false;

          render(() => <TestTooltip triggerProps={{ delay: 0 }} />);
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          flush();

          const popup = screen.getByTestId('popup');
          expect(popup).toHaveAttribute('data-starting-style');
          expect(popup).toHaveAttribute('data-open');
        });
      });
    },
  );

  describe('aria attributes', () => {
    it('does not add an aria-describedby attribute to the trigger (handled by the popup)', async () => {
      render(() => <ContainedTriggerTooltip rootProps={{ defaultOpen: true }} />);
      await settle();

      // The current implementation does not wire aria-describedby on the trigger.
      expect(screen.getByTestId('trigger')).not.toHaveAttribute('aria-describedby');
    });
  });

  describe('trigger unmount during the open delay', () => {
    function ContainedApp(props: { showTrigger: () => boolean }) {
      return (
        <Tooltip.Root>
          <Show when={props.showTrigger()}>
            <Tooltip.Trigger>Toggle</Tooltip.Trigger>
          </Show>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      );
    }

    function DetachedApp(props: { showTrigger: () => boolean }) {
      const handle = Tooltip.createHandle();
      return (
        <>
          <Show when={props.showTrigger()}>
            <Tooltip.Trigger handle={handle}>Toggle</Tooltip.Trigger>
          </Show>
          <Tooltip.Root handle={handle}>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </>
      );
    }

    it.each([
      { name: 'contained trigger', App: ContainedApp },
      { name: 'detached trigger', App: DetachedApp },
    ])('does not open once the hovered $name has unmounted', async ({ App }) => {
      const [showTrigger, setShowTrigger] = createSignal(true);
      render(() => <App showTrigger={showTrigger} />);
      await settle();

      const trigger = screen.getByRole('button', { name: 'Toggle' });
      hoverTrigger(trigger);

      await tick(1);

      setShowTrigger(false);
      await settle();

      await tick(OPEN_DELAY);

      expect(screen.queryByText('Content')).toBe(null);
    });
  });

  it('does not open when a touch pointer hovers the trigger', async () => {
    render(() => <ContainedTriggerTooltip />);
    await settle();

    const trigger = screen.getByTestId('trigger');

    fireEvent.pointerDown(trigger, { pointerType: 'touch' });
    fireEvent.mouseEnter(trigger);
    fireEvent.mouseMove(trigger);

    await tick(OPEN_DELAY);

    expect(screen.queryByText('Content')).toBe(null);
  });

  it('does not call onOpenChange again when the trigger is re-hovered while open', async () => {
    const handleChange = vi.fn();
    const [open, setOpen] = createSignal(false);

    render(() => (
      <ContainedTriggerTooltip
        rootProps={{
          get open() {
            return open();
          },
          onOpenChange: (nextOpen) => {
            handleChange(open());
            setOpen(nextOpen);
          },
        }}
      />
    ));
    await settle();

    expect(screen.queryByText('Content')).toBe(null);

    const trigger = screen.getByTestId('trigger');

    fireEvent.mouseEnter(trigger);
    fireEvent.mouseMove(trigger);

    await tick(OPEN_DELAY);

    expect(screen.getByText('Content')).not.toBe(null);
    expect(handleChange).toHaveBeenCalledTimes(1);

    // Hovering the already-open trigger again doesn't request another open.
    fireEvent.mouseEnter(trigger);
    fireEvent.mouseMove(trigger);

    await tick(OPEN_DELAY);

    expect(screen.getByText('Content')).not.toBe(null);
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenNthCalledWith(1, false);
  });

  it('closes when the trigger is unhovered after opening by default', async () => {
    render(() => <ContainedTriggerTooltip rootProps={{ defaultOpen: true }} />);
    await settle();

    expect(screen.getByText('Content')).not.toBe(null);

    fireEvent.mouseLeave(screen.getByTestId('trigger'));
    await settle();

    expect(screen.queryByText('Content')).toBe(null);
  });

  it('reopens when re-enabled if the disabled close was canceled', async () => {
    const [disabled, setDisabled] = createSignal(false);

    render(() => (
      <ContainedTriggerTooltip
        rootProps={{
          defaultOpen: true,
          get disabled() {
            return disabled();
          },
          onOpenChange: (open, details) => {
            if (!open && details.reason === REASONS.disabled) {
              details.cancel();
            }
          },
        }}
        triggerProps={{ delay: 0 }}
      />
    ));
    await settle();
    expect(screen.queryByText('Content')).not.toBe(null);

    setDisabled(true);
    await settle();
    expect(screen.queryByText('Content')).toBe(null);

    setDisabled(false);
    await settle();
    expect(screen.queryByText('Content')).not.toBe(null);
  });

  it('falls back to the event target when the composed path is empty', async () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger data-testid="outer-trigger" render={<span />}>
          Outer
          <Tooltip.Root>
            <Tooltip.Trigger data-testid="inner-trigger">Inner</Tooltip.Trigger>
          </Tooltip.Root>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup data-testid="outer-popup">Outer tooltip</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ));
    await settle();

    const outerTrigger = screen.getByTestId('outer-trigger');
    const innerTrigger = screen.getByTestId('inner-trigger');

    // Start the outer open delay so only nested trigger detection keeps it closed.
    fireEvent.pointerDown(outerTrigger, { pointerType: 'mouse' });
    fireEvent.pointerEnter(outerTrigger, { pointerType: 'mouse' });
    fireEvent.mouseEnter(outerTrigger);
    fireEvent.mouseMove(outerTrigger);

    // `composedPath()` is empty once an event has finished dispatching.
    const mouseOverEvent = new MouseEvent('mouseover', { bubbles: true, composed: true });
    Object.defineProperty(mouseOverEvent, 'composedPath', { value: () => [] });
    innerTrigger.dispatchEvent(mouseOverEvent);

    await tick(OPEN_DELAY);

    expect(screen.queryByTestId('outer-popup')).toBe(null);
  });
});

describe.skipIf(!isJSDOM)('<Tooltip.Root /> with real timers', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('keeps the payload while a controlled reopen moves to another trigger', async () => {
    const handle = Tooltip.createHandle<string>();
    const payloads: Array<string | undefined> = [];
    const [state, setState] = createSignal<{ open: boolean; triggerId: string | null }>({
      open: true,
      triggerId: 'first',
    });

    render(() => (
      <>
        <Tooltip.Trigger handle={handle} id="first" payload="First">
          First
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} id="second" payload="Second">
          Second
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle} open={state().open} triggerId={state().triggerId}>
          {(arg: { payload: string | undefined }) => {
            createRenderEffect(
              () => arg.payload,
              (payload) => {
                payloads.push(payload);
              },
            );
            return (
              <Tooltip.Portal>
                <Tooltip.Positioner>
                  <Tooltip.Popup>
                    <span>{arg.payload}</span>
                  </Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            );
          }}
        </Tooltip.Root>
      </>
    ));
    await settle();

    setState({ open: false, triggerId: null });
    await settle();

    payloads.length = 0;
    setState({ open: true, triggerId: 'second' });
    await settle();

    expect(payloads).not.toContain(undefined);
    expect(payloads.at(-1)).toBe('Second');
  });

  it('marks the popup data-instant dismiss when Escape closes it', async () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger delay={0}>Toggle</Tooltip.Trigger>
        <Tooltip.Portal keepMounted>
          <Tooltip.Positioner>
            <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ));
    await settle();
    const trigger = screen.getByRole('button', { name: 'Toggle' });

    trigger.focus();
    await waitFor(() => {
      expect(screen.getByTestId('popup')).toHaveAttribute('data-open');
    });

    fireEvent.keyDown(trigger, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.getByTestId('popup')).not.toHaveAttribute('data-open');
    });
    expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'dismiss');
  });

  it('closes a tooltip that is still open when another tooltip in the group opens', async () => {
    const handleFirstOpenChange = vi.fn();
    const user = userEvent.setup();
    render(() => (
      <Tooltip.Provider>
        <Tooltip.Root onOpenChange={handleFirstOpenChange}>
          <Tooltip.Trigger delay={0} closeDelay={10000}>
            First
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>First tooltip</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Second</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Second tooltip</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>
    ));
    await settle();

    await user.hover(screen.getByRole('button', { name: 'First' }));
    await screen.findByText('First tooltip');
    // The close delay keeps the first tooltip open after the pointer leaves.
    await user.unhover(screen.getByRole('button', { name: 'First' }));
    await settle();
    expect(screen.queryByText('First tooltip')).not.toBe(null);

    await user.hover(screen.getByRole('button', { name: 'Second' }));
    await screen.findByText('Second tooltip');

    await waitFor(() => {
      expect(screen.queryByText('First tooltip')).toBe(null);
    });
    expect(handleFirstOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: REASONS.none }),
    );
  });

  describe('close requests', () => {
    it('reports the active trigger for an Escape close', async () => {
      const onOpenChange = vi.fn();
      const user = userEvent.setup();
      render(() => (
        <Tooltip.Root defaultOpen onOpenChange={onOpenChange}>
          <Tooltip.Trigger>Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ));
      await settle();
      expect(screen.queryByText('Content')).not.toBe(null);

      await user.keyboard('[Escape]');
      await settle();

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange.mock.calls[0][1].reason).toBe(REASONS.escapeKey);
      expect(onOpenChange.mock.calls[0][1].trigger).toBe(
        screen.getByRole('button', { name: 'Trigger' }),
      );
    });
  });

  describe('hover changes', () => {
    it('commits a hover open while the hover event is dispatched', async () => {
      const popupPresentDuringEvent: boolean[] = [];
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ));
      await settle();
      const trigger = screen.getByRole('button', { name: 'Trigger' });

      function recordPopup() {
        popupPresentDuringEvent.push(screen.queryByText('Content') !== null);
      }

      // A listener added after the trigger's own runs once the tooltip has handled the event.
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      trigger.addEventListener('mouseenter', recordPopup);
      try {
        fireEvent.mouseEnter(trigger);
      } finally {
        trigger.removeEventListener('mouseenter', recordPopup);
      }

      expect(popupPresentDuringEvent).toEqual([true]);
    });
  });
});
