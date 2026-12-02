import { popupConformanceTests, createRenderer, act, flushMicrotasks, isJSDOM } from '#test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Popover } from '..';
import type { PopoverRoot } from './PopoverRoot';
import type { PopoverTrigger } from '../trigger/PopoverTrigger';
import type { PopoverPopup } from '../popup/PopoverPopup';
import { OPEN_DELAY } from '../utils/constants';
import { PATIENT_CLICK_THRESHOLD } from '../../internals/constants';
import { REASONS } from '../../internals/reasons';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { Menu } from '../../menu';
import { PreviewCard } from '../../preview-card';
import { Tooltip } from '../../tooltip';
import { usePopoverRootContext } from './PopoverRootContext';
import type { PopupTreeRegistry } from '../../utils/popups/tree/PopupTreeRegistry';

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
  const { render: renderUpstream } = createRenderer();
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

  describe('when using $name', () => {
    describe('nested popup interactions', () => {
      it('keeps the parent popover open when press starts in nested popover and ends outside', async () => {
        function Test() {
          return (
            <div>
              <button type="button" data-testid="outside">
                Outside
              </button>

              <Popover.Root defaultOpen>
                <Popover.Trigger>Parent</Popover.Trigger>
                <Popover.Portal>
                  <Popover.Positioner>
                    <Popover.Popup data-testid="parent-popup">
                      <Popover.Root>
                        <Popover.Trigger>Child</Popover.Trigger>
                        <Popover.Portal>
                          <Popover.Positioner>
                            <Popover.Popup data-testid="child-popup">Child content</Popover.Popup>
                          </Popover.Positioner>
                        </Popover.Portal>
                      </Popover.Root>
                    </Popover.Popup>
                  </Popover.Positioner>
                </Popover.Portal>
              </Popover.Root>
            </div>
          );
        }

        await renderUpstream(() => <Test />);

        expect(screen.queryByTestId('parent-popup')).not.toBe(null);

        const childTrigger = screen.getByRole('button', { name: 'Child' });

        fireEvent.click(childTrigger);

        const childPopup = await screen.findByTestId('child-popup');
        const outside = screen.getByTestId('outside');

        fireEvent.pointerDown(childPopup, { pointerType: 'mouse', button: 0 });
        fireEvent.click(outside);

        await waitFor(() => {
          expect(screen.queryByTestId('parent-popup')).not.toBe(null);
        });
        expect(screen.queryByTestId('child-popup')).not.toBe(null);
      });
    });
  });

  describe('hover open after a dismissal', () => {
    it('renders the open popup without the dismissal instant type', async () => {
      const renders: { open: boolean; instant: string | undefined }[] = [];

      const { user } = await renderUpstream(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0}>
            Trigger
          </Popover.Trigger>
          <Popover.Portal keepMounted>
            <Popover.Positioner>
              <Popover.Popup
                data-testid="popup"
                className={(state) => {
                  renders.push({ open: state.open, instant: state.instant });
                  return undefined;
                }}
              >
                Content
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      const trigger = screen.getByRole('button', { name: 'Trigger' });

      await user.click(trigger);
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toHaveAttribute('data-open');
      });
      await user.keyboard('[Escape]');
      await waitFor(() => {
        expect(screen.getByTestId('popup')).not.toHaveAttribute('data-open');
      });
      expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'dismiss');
      await user.unhover(trigger);
      renders.length = 0;

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.mouseEnter(trigger);
      fireEvent.mouseMove(trigger);
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toHaveAttribute('data-open');
      });

      expect(renders.find((entry) => entry.open)).toEqual({ open: true, instant: undefined });
    });
  });

  describe('popup tree membership', () => {
    it('keeps a hover-opened popover open when the pointer leaves it for an open popover nested in it', async () => {
      await renderUpstream(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0} closeDelay={0}>
            Parent
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="parent-positioner">
              <Popover.Popup data-testid="parent">
                <Popover.Root>
                  <Popover.Trigger openOnHover delay={0} closeDelay={0}>
                    Child
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Positioner data-testid="child-positioner">
                      <Popover.Popup data-testid="child">Child</Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Parent' });
      fireEvent.mouseEnter(trigger);
      fireEvent.mouseMove(trigger);
      const positioner = screen.getByTestId('parent-positioner');
      fireEvent.mouseLeave(trigger, { relatedTarget: positioner });
      fireEvent.mouseEnter(positioner);
      const childTrigger = screen.getByRole('button', { name: 'Child' });
      fireEvent.mouseEnter(childTrigger);
      fireEvent.mouseMove(childTrigger);
      await screen.findByTestId('child');
      await waitFor(() => {
        expect(screen.getByTestId('parent')).toBeVisible();
      });

      const childPositioner = screen.getByTestId('child-positioner');
      fireEvent.mouseLeave(childTrigger, { relatedTarget: childPositioner });
      fireEvent.mouseLeave(positioner, { relatedTarget: childPositioner });
      fireEvent.mouseEnter(childPositioner);
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('parent')).toBeVisible();
      });
      await waitFor(() => {
        expect(screen.getByTestId('child')).toBeVisible();
      });
    });

    it('closes only a kept-mounted nested popover on Escape from the parent while it is open, then the parent', async () => {
      const { user } = await renderUpstream(() => (
        <Popover.Root>
          <Popover.Trigger>Parent</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="parent">
                <button type="button">Inside parent</button>
                <Popover.Root>
                  <Popover.Trigger>Child</Popover.Trigger>
                  <Popover.Portal keepMounted>
                    <Popover.Positioner>
                      <Popover.Popup data-testid="child">Child</Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      await user.click(screen.getByRole('button', { name: 'Parent' }));
      await screen.findByTestId('parent');
      expect(screen.getByTestId('child')).not.toBeVisible();

      await user.click(screen.getByRole('button', { name: 'Child' }));
      await waitFor(() => {
        expect(screen.getByTestId('child')).toBeVisible();
      });
      const insideParent = screen.getByRole('button', { name: 'Inside parent' });
      await act(async () => insideParent.focus());
      expect(screen.getByTestId('child')).toBeVisible();

      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(screen.getByTestId('child')).not.toBeVisible();
      });
      expect(screen.getByTestId('parent')).toBeVisible();

      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(screen.queryByTestId('parent')).toBe(null);
      });
    });
  });
});

describe.skipIf(!isJSDOM)('<Popover.Root /> with real timers', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describe('data-instant with a controlled `open` prop', () => {
    async function renderControlled() {
      const [open, setOpenSignal] = createSignal(false);
      const user = userEvent.setup();
      render(() => (
        <Popover.Root open={open()} onOpenChange={(next) => setOpenSignal(next)}>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal keepMounted>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const setOpen = async (value: boolean) => {
        setOpenSignal(value);
        await settle();
      };

      screen.getByRole('button', { name: 'Trigger' }).focus();
      await user.keyboard('[Enter]');
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toHaveAttribute('data-open');
      });
      expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'click');

      return { user, setOpen };
    }

    it('keeps the instant type of a close request the parent accepts', async () => {
      const { user } = await renderControlled();

      await user.keyboard('[Escape]');

      await waitFor(() => {
        expect(screen.getByTestId('popup')).not.toHaveAttribute('data-open');
      });
      expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'dismiss');
    });

    it('drops the instant type of the open request when the prop closes the popup', async () => {
      const { setOpen } = await renderControlled();

      await setOpen(false);

      await waitFor(() => {
        expect(screen.getByTestId('popup')).not.toHaveAttribute('data-open');
      });
      expect(screen.getByTestId('popup')).not.toHaveAttribute('data-instant');
    });

    it('drops the instant type of a dismissal when the prop reopens the popup', async () => {
      const { user, setOpen } = await renderControlled();
      await user.keyboard('[Escape]');
      await waitFor(() => {
        expect(screen.getByTestId('popup')).not.toHaveAttribute('data-open');
      });
      expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'dismiss');

      await setOpen(true);

      await waitFor(() => {
        expect(screen.getByTestId('popup')).toHaveAttribute('data-open');
      });
      expect(screen.getByTestId('popup')).not.toHaveAttribute('data-instant');
    });
  });

  describe('close requests', () => {
    it('reports the active trigger for an outside press close', async () => {
      const onOpenChange = vi.fn();
      const user = userEvent.setup();
      render(() => (
        <div>
          <button type="button">Outside</button>
          <Popover.Root onOpenChange={onOpenChange}>
            <Popover.Trigger>Trigger A</Popover.Trigger>
            <Popover.Trigger>Trigger B</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>Content</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ));
      await settle();
      const triggerB = screen.getByRole('button', { name: 'Trigger B' });

      await user.click(triggerB);
      await settle();
      expect(screen.queryByText('Content')).not.toBe(null);
      fireEvent.click(screen.getByRole('button', { name: 'Outside' }));
      await waitFor(() => {
        expect(screen.queryByText('Content')).toBe(null);
      });

      expect(onOpenChange).toHaveBeenCalledTimes(2);
      expect(onOpenChange.mock.calls[1][1].reason).toBe(REASONS.outsidePress);
      expect(onOpenChange.mock.calls[1][1].trigger).toBe(triggerB);
    });

    it('marks a close without a reason as a dismissal', async () => {
      const handle = Popover.createHandle();
      render(() => (
        <Popover.Root handle={handle} defaultOpen>
          <Popover.Trigger handle={handle}>Trigger</Popover.Trigger>
          <Popover.Portal keepMounted>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">Content</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();
      expect(screen.getByTestId('popup')).toHaveAttribute('data-open');

      handle.store.setOpen(
        false,
        createChangeEventDetails(undefined as unknown as typeof REASONS.none),
      );
      await settle();

      expect(screen.getByTestId('popup')).not.toHaveAttribute('data-open');
      expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'dismiss');
    });
  });

  describe('nested popups from other families', () => {
    function openPopoverOnHover() {
      const trigger = screen.getByRole('button', { name: 'Popover' });
      fireEvent.mouseEnter(trigger);
      fireEvent.mouseMove(trigger);
      const positioner = screen.getByTestId('popover-positioner');
      fireEvent.mouseLeave(trigger, { relatedTarget: positioner });
      fireEvent.mouseEnter(positioner);
    }

    // These pin current behavior, including limitations, so a change to it is a deliberate decision.
    it('currently closes the popover along with a hover-opened preview card inside it on Escape from the popover', async () => {
      const user = userEvent.setup();
      render(() => (
        <Popover.Root>
          <Popover.Trigger>Popover</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popover-popup">
                <button type="button">Inside</button>
                <PreviewCard.Root>
                  <PreviewCard.Trigger href="#" delay={0}>
                    Card
                  </PreviewCard.Trigger>
                  <PreviewCard.Portal>
                    <PreviewCard.Positioner>
                      <PreviewCard.Popup data-testid="card-popup">Card content</PreviewCard.Popup>
                    </PreviewCard.Positioner>
                  </PreviewCard.Portal>
                </PreviewCard.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      await user.click(screen.getByRole('button', { name: 'Popover' }));
      const inside = await screen.findByRole('button', { name: 'Inside' });
      inside.focus();
      await settle();

      const cardTrigger = screen.getByText('Card');
      fireEvent.mouseEnter(cardTrigger);
      fireEvent.mouseMove(cardTrigger);
      await waitFor(() => {
        expect(screen.queryByTestId('card-popup')).not.toBe(null);
      });
      // Focus stays in the popover, outside the preview card and its trigger.
      expect(inside).toHaveFocus();

      await user.keyboard('{Escape}');

      // Current behavior, not necessarily the desired one: the preview card is in another popup tree,
      // so it doesn't keep the Escape from the popover. Hover content would ideally close on its own.
      await waitFor(() => {
        expect(screen.queryByTestId('card-popup')).toBe(null);
      });
      await waitFor(() => {
        expect(screen.queryByTestId('popover-popup')).toBe(null);
      });
    });

    it('currently closes a hover-opened popover when the pointer leaves it for a tooltip popup opened inside it', async () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0} closeDelay={0}>
            Popover
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="popover-positioner">
              <Popover.Popup data-testid="popover-popup">
                <Tooltip.Root>
                  <Tooltip.Trigger delay={0}>Tooltip</Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Positioner>
                      <Tooltip.Popup data-testid="tooltip-popup">Hint</Tooltip.Popup>
                    </Tooltip.Positioner>
                  </Tooltip.Portal>
                </Tooltip.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      openPopoverOnHover();
      await settle();
      const tooltipTrigger = screen.getByRole('button', { name: 'Tooltip' });
      fireEvent.mouseEnter(tooltipTrigger);
      fireEvent.mouseMove(tooltipTrigger);
      await waitFor(() => {
        expect(screen.queryByTestId('tooltip-popup')).not.toBe(null);
      });
      // The positioner hides the popup until its first position resolves.
      await waitFor(() => {
        expect(screen.getByTestId('popover-popup')).toBeVisible();
      });

      const tooltipPopup = screen.getByTestId('tooltip-popup');
      fireEvent.mouseLeave(tooltipTrigger, { relatedTarget: tooltipPopup });
      fireEvent.mouseLeave(screen.getByTestId('popover-positioner'), {
        relatedTarget: tooltipPopup,
      });
      fireEvent.mouseEnter(tooltipPopup);

      // A known limitation: a tooltip reads the popup tree but doesn't join it (joining changes other
      // behavior), so its popup doesn't count as part of the popover.
      await waitFor(() => {
        expect(screen.queryByTestId('popover-popup')).toBe(null);
      });
    });

    function setupPopoverWithMenuTriggers(onOpenChange?: PopoverRoot.Props['onOpenChange']) {
      const menuHandle = Menu.createHandle<number>();
      render(() => (
        <Popover.Root defaultOpen onOpenChange={onOpenChange}>
          <Popover.Trigger>Popover</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popover-popup">
                <Menu.Trigger handle={menuHandle} id="menu-trigger-1" payload={1}>
                  Menu 1
                </Menu.Trigger>
                <Menu.Trigger handle={menuHandle} id="menu-trigger-2" payload={2}>
                  Menu 2
                </Menu.Trigger>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
          <Menu.Root handle={menuHandle}>
            {(arg: { payload: number | undefined }) => (
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup data-testid="menu-popup">
                    <Menu.Item>
                      {/* Wrapped: a dynamic text child of a Base UI part doesn't update yet. */}
                      <span>{`Item ${String(arg.payload)}`}</span>
                    </Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            )}
          </Menu.Root>
        </Popover.Root>
      ));
      return userEvent.setup();
    }

    it('keeps the popover open while pressing between the triggers of a nested menu', async () => {
      const handlePopoverOpenChange = vi.fn();
      const user = setupPopoverWithMenuTriggers(handlePopoverOpenChange);
      await settle();

      const menuTrigger1 = screen.getByRole('button', { name: 'Menu 1' });
      const menuTrigger2 = screen.getByRole('button', { name: 'Menu 2' });

      await user.click(menuTrigger1);
      await screen.findByRole('menuitem', { name: 'Item 1' });
      expect(menuTrigger1).toHaveAttribute('aria-expanded', 'true');

      await user.click(menuTrigger2);
      await screen.findByRole('menuitem', { name: 'Item 2' });

      expect(menuTrigger2).toHaveAttribute('aria-expanded', 'true');
      expect(menuTrigger1).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByTestId('popover-popup')).toBeVisible();
      expect(handlePopoverOpenChange).not.toHaveBeenCalled();
    });

    it('closes on Escape after a nested menu that switched triggers has closed', async () => {
      const user = setupPopoverWithMenuTriggers();
      await settle();

      await user.click(screen.getByRole('button', { name: 'Menu 1' }));
      await screen.findByRole('menuitem', { name: 'Item 1' });
      await user.click(screen.getByRole('button', { name: 'Menu 2' }));
      await screen.findByRole('menuitem', { name: 'Item 2' });

      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(screen.queryByTestId('menu-popup')).toBe(null);
      });
      expect(screen.getByTestId('popover-popup')).toBeVisible();

      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(screen.queryByTestId('popover-popup')).toBe(null);
      });
    });
  });

  describe('popup tree membership', () => {
    it('knows its tree, node and parent from the first render, and registers its node under that id', async () => {
      const stores: Array<{ tree: unknown; nodeId: unknown; parentNodeId: unknown }> = [];
      function Membership(props: { level: number }) {
        const store = usePopoverRootContext();
        stores[props.level] ??= {
          tree: store.select('popupTree'),
          nodeId: store.select('popupNodeId'),
          parentNodeId: store.select('popupParentNodeId'),
        };
        return null;
      }

      render(() => (
        <Popover.Root defaultOpen>
          <Membership level={0} />
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Root defaultOpen>
                  <Membership level={1} />
                  <Popover.Portal>
                    <Popover.Positioner>
                      <Popover.Popup>Inner</Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const [outer, inner] = stores;
      expect(outer.tree).not.toBe(null);
      expect(outer.nodeId).toEqual(expect.any(String));
      expect(outer.parentNodeId).toBe(null);
      expect(inner.tree).toBe(outer.tree);
      expect(inner.parentNodeId).toBe(outer.nodeId);
      const tree = outer.tree as PopupTreeRegistry;
      expect(tree.getNode(inner.nodeId as string)?.parentId).toBe(outer.nodeId);
    });

    it('closes on Escape and on an outside press while a kept-mounted popover nested in it is closed', async () => {
      const user = userEvent.setup();
      render(() => (
        <div>
          <button type="button">Outside</button>
          <Popover.Root>
            <Popover.Trigger>Parent</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="parent">
                  <Popover.Root>
                    <Popover.Trigger>Child</Popover.Trigger>
                    <Popover.Portal keepMounted>
                      <Popover.Positioner>
                        <Popover.Popup data-testid="child">Child</Popover.Popup>
                      </Popover.Positioner>
                    </Popover.Portal>
                  </Popover.Root>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ));
      await settle();

      const parentTrigger = screen.getByRole('button', { name: 'Parent' });
      await user.click(parentTrigger);
      await screen.findByTestId('parent');
      expect(screen.getByTestId('child')).not.toBeVisible();

      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(screen.queryByTestId('parent')).toBe(null);
      });

      await user.click(parentTrigger);
      await screen.findByTestId('parent');

      await user.click(screen.getByRole('button', { name: 'Outside' }));
      await waitFor(() => {
        expect(screen.queryByTestId('parent')).toBe(null);
      });
    });

    it('closes a hover-opened popover on leave while a kept-mounted popover nested in it is closed', async () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={0} closeDelay={0}>
            Parent
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner data-testid="parent-positioner">
              <Popover.Popup data-testid="parent">
                <Popover.Root>
                  <Popover.Trigger>Child</Popover.Trigger>
                  <Popover.Portal keepMounted>
                    <Popover.Positioner>
                      <Popover.Popup data-testid="child">Child</Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const trigger = screen.getByRole('button', { name: 'Parent' });
      fireEvent.mouseEnter(trigger);
      fireEvent.mouseMove(trigger);
      await settle();
      const positioner = screen.getByTestId('parent-positioner');
      fireEvent.mouseLeave(trigger, { relatedTarget: positioner });
      fireEvent.mouseEnter(positioner);
      // The positioner hides the popup until its first position resolves.
      await waitFor(() => {
        expect(screen.getByTestId('parent')).toBeVisible();
      });
      // The nested popover stays mounted while closed.
      expect(screen.getByTestId('child')).not.toBeVisible();

      fireEvent.mouseLeave(positioner, { relatedTarget: document.body });

      await waitFor(() => {
        expect(screen.queryByTestId('parent')).toBe(null);
      });
    });
  });
});

popupConformanceTests({
  createComponent: (props) => (
    <Popover.Root {...props.root}>
      <Popover.Trigger {...props.trigger}>Open menu</Popover.Trigger>
      <Popover.Portal {...props.portal}>
        <Popover.Positioner>
          <Popover.Popup {...props.popup}>Content</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  ),
  render: createRenderer().render,
  triggerMouseAction: 'click',
  expectedPopupRole: 'dialog',
});
