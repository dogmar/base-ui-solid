/* eslint-disable react/jsx-fragments */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
import { Popover } from '..';
import type { PopoverRoot } from './PopoverRoot';
import type { PopoverTrigger } from '../trigger/PopoverTrigger';
import type { PopoverPopup } from '../popup/PopoverPopup';
import { OPEN_DELAY } from '../utils/constants';
import { PATIENT_CLICK_THRESHOLD } from '../../internals/constants';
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

interface TestPopoverProps {
  rootProps?: PopoverRoot.Props | undefined;
  triggerProps?: PopoverTrigger.Props | undefined;
  popupProps?: PopoverPopup.Props | undefined;
  includeBackdrop?: boolean | undefined;
  keepMounted?: boolean | undefined;
}

function ContainedTriggerPopover(props: TestPopoverProps): JSX.Element {
  return (
    <Popover.Root {...(props.rootProps ?? {})}>
      <Popover.Trigger data-testid="trigger" {...(props.triggerProps ?? {})}>
        Open
      </Popover.Trigger>
      <Popover.Portal keepMounted={props.keepMounted}>
        {props.includeBackdrop ? <Popover.Backdrop data-testid="backdrop" /> : null}
        <Popover.Positioner data-testid="positioner">
          <Popover.Popup data-testid="popup" {...(props.popupProps ?? {})}>
            <Popover.Title>Title text</Popover.Title>
            <Popover.Description>Description text</Popover.Description>
            <p>Popover content</p>
            <Popover.Close data-testid="close">Close</Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function DetachedTriggerPopover(props: TestPopoverProps): JSX.Element {
  const popoverHandle = Popover.createHandle();

  return (
    <>
      <Popover.Trigger data-testid="trigger" handle={popoverHandle} {...(props.triggerProps ?? {})}>
        Open
      </Popover.Trigger>
      <Popover.Root handle={popoverHandle} {...(props.rootProps ?? {})}>
        <Popover.Portal keepMounted={props.keepMounted}>
          {props.includeBackdrop ? <Popover.Backdrop data-testid="backdrop" /> : null}
          <Popover.Positioner data-testid="positioner">
            <Popover.Popup data-testid="popup" {...(props.popupProps ?? {})}>
              <Popover.Title>Title text</Popover.Title>
              <Popover.Description>Description text</Popover.Description>
              <p>Popover content</p>
              <Popover.Close data-testid="close">Close</Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}

function MultipleDetachedTriggersPopover(props: TestPopoverProps): JSX.Element {
  const popoverHandle = Popover.createHandle();

  return (
    <>
      <Popover.Trigger data-testid="trigger" handle={popoverHandle} {...(props.triggerProps ?? {})}>
        Open
      </Popover.Trigger>
      <Popover.Trigger data-testid="trigger-2" handle={popoverHandle}>
        Open another
      </Popover.Trigger>
      <Popover.Root handle={popoverHandle} {...(props.rootProps ?? {})}>
        <Popover.Portal keepMounted={props.keepMounted}>
          {props.includeBackdrop ? <Popover.Backdrop data-testid="backdrop" /> : null}
          <Popover.Positioner data-testid="positioner">
            <Popover.Popup data-testid="popup" {...(props.popupProps ?? {})}>
              <Popover.Title>Title text</Popover.Title>
              <Popover.Description>Description text</Popover.Description>
              <p>Popover content</p>
              <Popover.Close data-testid="close">Close</Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}

/**
 * Simulates an "intentional" outside mouse press: a press that begins and ends
 * on the target while the popup is open, followed by its click.
 */
function outsideMousePress(target: Element) {
  fireEvent.pointerDown(target, { pointerType: 'mouse' });
  fireEvent.mouseDown(target);
  fireEvent.mouseUp(target);
  fireEvent.click(target, { detail: 1 });
}

function hoverTrigger(trigger: Element) {
  fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
  fireEvent.mouseEnter(trigger);
  fireEvent.mouseMove(trigger);
}

function getInternalBackdrop(): Element | null {
  return document.querySelector('[data-base-ui-inert][role="presentation"]');
}

describe.skipIf(!isJSDOM)('<Popover.Root />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describe.each([
    ['contained triggers', ContainedTriggerPopover],
    ['detached triggers', DetachedTriggerPopover],
    ['multiple detached triggers', MultipleDetachedTriggersPopover],
  ] as Array<[string, (props: TestPopoverProps) => JSX.Element]>)(
    'when using %s',
    (_name, TestPopover) => {
      describe('uncontrolled open', () => {
        it('opens on trigger click and closes when the trigger is clicked again', async () => {
          render(() => <TestPopover />);
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();

          const trigger = screen.getByTestId('trigger');

          fireEvent.click(trigger);
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
        });

        it('closes on close button press', async () => {
          render(() => <TestPopover />);
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();

          fireEvent.click(screen.getByTestId('close'));
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
        });
      });

      describe('prop: defaultOpen', () => {
        it('should open when the component is rendered', async () => {
          render(() => <TestPopover rootProps={{ defaultOpen: true }} />);
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();
        });

        it('should not open when the component is rendered and open is controlled', async () => {
          render(() => <TestPopover rootProps={{ defaultOpen: true, open: false }} />);
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
        });

        it('should not close when the component is rendered and open is controlled', async () => {
          render(() => <TestPopover rootProps={{ defaultOpen: true, open: true }} />);
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();
        });
      });

      describe('controlled open', () => {
        it('follows the open prop', async () => {
          const [open, setOpen] = createSignal(false);
          render(() => <TestPopover rootProps={{ open: open() }} />);
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();

          setOpen(true);
          await settle();
          expect(screen.getByTestId('popup')).toBeInTheDocument();

          setOpen(false);
          await settle();
          expect(screen.queryByTestId('popup')).toBeNull();
        });

        it('should call onOpenChange when the open state changes', async () => {
          const handleChange = vi.fn();
          const [open, setOpen] = createSignal(false);

          render(() => (
            <TestPopover
              rootProps={{
                open: open(),
                onOpenChange: (nextOpen, eventDetails) => {
                  handleChange(nextOpen, eventDetails);
                  setOpen(nextOpen);
                },
              }}
            />
          ));
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(handleChange).toHaveBeenCalledTimes(1);
          expect(handleChange.mock.calls[0][0]).toBe(true);

          fireEvent.click(screen.getByTestId('close'));
          await settle();

          expect(handleChange).toHaveBeenCalledTimes(2);
          expect(handleChange.mock.calls[1][0]).toBe(false);
        });
      });

      describe('prop: onOpenChange', () => {
        it('reports reasons for trigger press and close press', async () => {
          const handleOpenChange = vi.fn();
          render(() => <TestPopover rootProps={{ onOpenChange: handleOpenChange }} />);
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();
          fireEvent.click(screen.getByTestId('close'));
          await settle();

          expect(handleOpenChange).toHaveBeenCalledTimes(2);
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.triggerPress);
          expect(handleOpenChange.mock.calls[1][1].reason).toBe(REASONS.closePress);
        });

        it('reports the escape key reason', async () => {
          const handleOpenChange = vi.fn();
          render(() => (
            <TestPopover rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange }} />
          ));
          await settle();

          fireEvent.keyDown(document.body, { key: 'Escape' });
          await settle();

          expect(handleOpenChange).toHaveBeenCalledTimes(1);
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.escapeKey);
          expect(screen.queryByTestId('popup')).toBeNull();
        });

        it('reports the outside press reason for a non-modal popover', async () => {
          const handleOpenChange = vi.fn();
          render(() => (
            <TestPopover rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange }} />
          ));
          await settle();

          outsideMousePress(document.body);
          await settle();

          expect(handleOpenChange).toHaveBeenCalledTimes(1);
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
          expect(screen.queryByTestId('popup')).toBeNull();
        });

        it('reports the outside press reason when pressing the internal backdrop of a modal popover', async () => {
          const handleOpenChange = vi.fn();
          render(() => (
            <TestPopover
              rootProps={{ defaultOpen: true, modal: true, onOpenChange: handleOpenChange }}
            />
          ));
          await settle();

          outsideMousePress(getInternalBackdrop()!);
          await settle();

          expect(handleOpenChange).toHaveBeenCalledTimes(1);
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
        });

        it('cancel() prevents opening while uncontrolled', async () => {
          render(() => (
            <TestPopover
              rootProps={{
                onOpenChange: (nextOpen, eventDetails) => {
                  if (nextOpen) {
                    eventDetails.cancel();
                  }
                },
              }}
            />
          ));
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
        });
      });

      describe('prop: modal', () => {
        it('renders an internal backdrop when `true`', async () => {
          render(() => <TestPopover rootProps={{ modal: true }} />);
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();
          expect(getInternalBackdrop()).not.toBeNull();
        });

        it('does not render an internal backdrop when `false`', async () => {
          render(() => <TestPopover rootProps={{ modal: false }} />);
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();
          expect(getInternalBackdrop()).toBeNull();
        });

        it('does not render an internal backdrop when `trap-focus`', async () => {
          render(() => <TestPopover rootProps={{ modal: 'trap-focus' }} />);
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();
          expect(getInternalBackdrop()).toBeNull();
        });

        it('closes on outside press when `trap-focus`', async () => {
          render(() => <TestPopover rootProps={{ defaultOpen: true, modal: 'trap-focus' }} />);
          await settle();

          outsideMousePress(document.body);
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
        });
      });

      describe('prop: actionsRef', () => {
        it('closes the popover when the `close` method is called', async () => {
          const actionsRef: { current: PopoverRoot.Actions | null } = { current: null };
          const handleOpenChange = vi.fn();
          render(() => (
            <TestPopover
              rootProps={{ defaultOpen: true, actionsRef, onOpenChange: handleOpenChange }}
            />
          ));
          await settle();

          expect(actionsRef.current).not.toBeNull();
          actionsRef.current!.close();
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.imperativeAction);
        });

        it('unmounts the popover when the `unmount` method is called', async () => {
          const actionsRef: { current: PopoverRoot.Actions | null } = { current: null };

          render(() => (
            <TestPopover
              rootProps={{
                actionsRef,
                defaultOpen: true,
                onOpenChange: (open, details) => {
                  if (!open) {
                    details.preventUnmountOnClose();
                  }
                },
              }}
            />
          ));
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();

          fireEvent.keyDown(document.body, { key: 'Escape' });
          await settle();

          // The close is prevented from unmounting.
          expect(screen.getByTestId('popup')).toBeInTheDocument();

          actionsRef.current?.unmount();
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
        });
      });

      describe('focus management', () => {
        it('moves focus inside the popup when opened with a keyboard click', async () => {
          render(() => <TestPopover />);
          await settle();

          const trigger = screen.getByTestId('trigger') as HTMLElement;
          trigger.focus();
          fireEvent.click(trigger, { detail: 0 });
          await settle();

          const popup = screen.getByTestId('popup');
          await waitFor(() => {
            expect(popup.contains(document.activeElement)).toBe(true);
          });
        });

        it('returns focus to the trigger when closed with Escape', async () => {
          render(() => <TestPopover />);
          await settle();

          const trigger = screen.getByTestId('trigger') as HTMLElement;
          trigger.focus();
          fireEvent.click(trigger, { detail: 0 });
          await settle();

          const popup = screen.getByTestId('popup');
          await waitFor(() => {
            expect(popup.contains(document.activeElement)).toBe(true);
          });

          fireEvent.keyDown(popup, { key: 'Escape' });
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
          await waitFor(() => {
            expect(screen.getByTestId('trigger')).toHaveFocus();
          });
        });
      });

      describe('aria attributes', () => {
        it('wires aria-haspopup, aria-expanded and aria-controls on the trigger', async () => {
          render(() => <TestPopover />);
          await settle();

          const trigger = screen.getByTestId('trigger');
          expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
          expect(trigger).toHaveAttribute('aria-expanded', 'false');
          expect(trigger).not.toHaveAttribute('aria-controls');

          fireEvent.click(trigger);
          await settle();

          const popup = screen.getByTestId('popup');
          const updatedTrigger = screen.getByTestId('trigger');
          expect(updatedTrigger).toHaveAttribute('aria-expanded', 'true');
          await waitFor(() => {
            expect(screen.getByTestId('trigger')).toHaveAttribute(
              'aria-controls',
              popup.getAttribute('id')!,
            );
          });
        });

        it('labels the popup with the title and description elements', async () => {
          render(() => <TestPopover rootProps={{ defaultOpen: true }} />);
          await settle();

          const popup = screen.getByTestId('popup');
          const title = screen.getByText('Title text');
          const description = screen.getByText('Description text');

          expect(popup).toHaveAttribute('aria-labelledby', title.getAttribute('id')!);
          expect(popup).toHaveAttribute('aria-describedby', description.getAttribute('id')!);
          expect(popup).toHaveAttribute('role', 'dialog');
        });
      });

      describe('prop: Backdrop', () => {
        it('renders the user backdrop while mounted', async () => {
          render(() => <TestPopover includeBackdrop />);
          await settle();

          expect(screen.queryByTestId('backdrop')).toBeNull();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          const backdrop = screen.getByTestId('backdrop');
          expect(backdrop).toBeInTheDocument();
          expect(backdrop).toHaveAttribute('role', 'presentation');
          expect(backdrop).toHaveAttribute('data-open');
        });
      });

      describe('transition status data attributes', () => {
        it('applies data-starting-style on open with animations enabled', async () => {
          (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = false;

          render(() => <TestPopover />);
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          flush();

          const popup = screen.getByTestId('popup');
          expect(popup).toHaveAttribute('data-starting-style');
          expect(popup).toHaveAttribute('data-open');

          (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
        });
      });

      describe('prop: openOnHover', () => {
        beforeEach(() => {
          vi.useFakeTimers();
        });

        afterEach(() => {
          vi.useRealTimers();
        });

        it('opens after the rest delay when hovered', async () => {
          render(() => <TestPopover triggerProps={{ openOnHover: true }} />);
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();

          await tick(OPEN_DELAY);

          expect(screen.getByTestId('popup')).toBeInTheDocument();
        });

        it('respects a custom delay', async () => {
          render(() => <TestPopover triggerProps={{ openOnHover: true, delay: 100 }} />);
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();

          await tick(100);

          expect(screen.getByTestId('popup')).toBeInTheDocument();
        });

        it('closes after closeDelay when unhovered', async () => {
          render(() => (
            <TestPopover triggerProps={{ openOnHover: true, delay: 0, closeDelay: 100 }} />
          ));
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await tick(0);

          expect(screen.getByTestId('popup')).toBeInTheDocument();

          fireEvent.mouseLeave(trigger);
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();

          await tick(100);

          expect(screen.queryByTestId('popup')).toBeNull();
        });

        it('ignores an impatient click right after a hover open', async () => {
          render(() => <TestPopover triggerProps={{ openOnHover: true, delay: 0 }} />);
          await settle();

          const trigger = screen.getByTestId('trigger');
          hoverTrigger(trigger);
          await tick(0);

          expect(screen.getByTestId('popup')).toBeInTheDocument();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          // The click arrived within the patient click threshold, so it does not close.
          expect(screen.getByTestId('popup')).toBeInTheDocument();

          await tick(PATIENT_CLICK_THRESHOLD);

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
        });
      });
    },
  );

  describe('prop: children as render function', () => {
    it('passes the payload to a render-function child', async () => {
      render(() => (
        <Popover.Root>
          {(arg: { payload?: string | undefined }) => (
            <>
              <Popover.Trigger data-testid="trigger" payload="hello">
                Open
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid="popup">{arg.payload ?? 'none'}</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </>
          )}
        </Popover.Root>
      ));
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      await waitFor(() => {
        expect(screen.getByTestId('popup').textContent).toBe('hello');
      });
    });

    it('updates the payload when another trigger takes over the open popup', async () => {
      render(() => (
        <Popover.Root>
          {(arg: { payload?: string | undefined }) => (
            <>
              <Popover.Trigger data-testid="trigger-a" payload="a">
                A
              </Popover.Trigger>
              <Popover.Trigger data-testid="trigger-b" payload="b">
                B
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid="popup">{arg.payload ?? 'none'}</Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </>
          )}
        </Popover.Root>
      ));
      await settle();

      fireEvent.click(screen.getByTestId('trigger-a'));
      await settle();
      expect(screen.getByTestId('popup').textContent).toBe('a');

      fireEvent.click(screen.getByTestId('trigger-b'));
      await settle();
      expect(screen.getByTestId('popup').textContent).toBe('b');
    });
  });
});
