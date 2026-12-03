import {
  createRenderEffect,
  createEffect,
  onCleanup,
  Show,
  createSignal,
  flush,
  merge,
} from 'solid-js';
import {
  renderWithProps,
  act,
  flushMicrotasks,
  isJSDOM,
  popupConformanceTests,
  createRenderer,
  dialogRootSharedTests,
  wait,
} from '#test-utils';
import { afterEach, beforeEach, describe, expect, it, vi, onTestFinished } from 'vitest';
import type { CDPSession } from '@vitest/browser-playwright';
import { AlertDialog } from '@base-ui/solid/alert-dialog';
import { Menu } from '@base-ui/solid/menu';
import { Popover } from '@base-ui/solid/popover';
import { Select } from '@base-ui/solid/select';
import { NumberField } from '@base-ui/solid/number-field';
import { ScrollArea } from '@base-ui/solid/scroll-area';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { platform } from '../../base-utils/platform';
import { useTimeout } from '../../solid-utils/timers';
import { useDialogRootContext } from './DialogRootContext';
import { DialogStore } from '../store/DialogStore';
import { DialogInteractions } from './useDialogRoot';

import { createRef } from '../../solid-utils/refs';

import { Dialog } from '..';

import type { DialogRoot } from './DialogRoot';

import type { DialogTrigger } from '../trigger/DialogTrigger';

import type { DialogPopup } from '../popup/DialogPopup';

import { REASONS } from '../../internals/reasons';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

interface TestDialogProps {
  rootProps?: DialogRoot.Props | undefined;
  triggerProps?: DialogTrigger.Props | undefined;
  popupProps?: DialogPopup.Props | undefined;
  portalProps?: Dialog.Portal.Props | undefined;
  includeBackdrop?: boolean | undefined;
  keepMounted?: boolean | undefined;
  omitTrigger?: boolean | undefined;
  triggerWrapper?: (trigger: (props: Dialog.Trigger.Props) => JSX.Element) => JSX.Element;
}

function TestTrigger(props: TestDialogProps & { handle?: Dialog.Trigger.Props['handle'] }) {
  const renderTrigger = (buttonProps: Dialog.Trigger.Props) => (
    <Dialog.Trigger
      data-testid="trigger"
      handle={props.handle}
      {...buttonProps}
      {...props.triggerProps}
    >
      {props.triggerProps?.children ?? 'Open'}
    </Dialog.Trigger>
  );
  return props.triggerWrapper ? props.triggerWrapper(renderTrigger) : renderTrigger({});
}

function ContainedTriggerDialog(props: TestDialogProps): JSX.Element {
  return (
    <Dialog.Root {...props.rootProps}>
      {!props.omitTrigger && <TestTrigger {...props} />}
      <Dialog.Portal keepMounted={props.keepMounted} {...props.portalProps}>
        {props.portalProps?.children ?? (
          <>
            {props.includeBackdrop && (
              <Dialog.Backdrop
                data-testid="backdrop"
                style={{ position: 'fixed', 'z-index': 10, inset: '0' }}
              />
            )}
            <Dialog.Popup
              data-testid="popup"
              style={{ position: 'fixed', 'z-index': 10 }}
              {...props.popupProps}
            >
              {props.popupProps?.children ?? (
                <>
                  <Dialog.Title>Title text</Dialog.Title>
                  <Dialog.Description>Description text</Dialog.Description>
                  <p>Dialog content</p>
                  <Dialog.Close data-testid="close">Close</Dialog.Close>
                </>
              )}
            </Dialog.Popup>
          </>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function DetachedTriggerDialog(props: TestDialogProps & { multiple?: boolean }): JSX.Element {
  const handle = Dialog.createHandle();
  return (
    <>
      <TestTrigger {...props} handle={handle} />
      {props.multiple && (
        <Dialog.Trigger data-testid="trigger-2" handle={handle}>
          Open another
        </Dialog.Trigger>
      )}
      <ContainedTriggerDialog
        {...props}
        rootProps={merge(props.rootProps ?? {}, { handle })}
        omitTrigger
      />
    </>
  );
}

function MultipleDetachedTriggersDialog(props: TestDialogProps) {
  return <DetachedTriggerDialog {...props} multiple />;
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

function getInternalBackdrop(): Element | null {
  return document.querySelector('[data-base-ui-inert][role="presentation"]');
}

describe('<Dialog.Root />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describe.each([
    { name: 'contained triggers', Component: ContainedTriggerDialog },
    { name: 'detached triggers', Component: DetachedTriggerDialog },
    { name: 'multiple detached triggers', Component: MultipleDetachedTriggersDialog },
  ] satisfies Array<{ name: string; Component: (props: TestDialogProps) => JSX.Element }>)(
    'when using $name',
    ({ Component: TestDialog }) => {
      describe('uncontrolled open', () => {
        it('opens on trigger click and closes on close press', async () => {
          render(() => <TestDialog />);
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();

          fireEvent.click(screen.getByTestId('close'));
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
        });

        it('renders open initially with defaultOpen', async () => {
          render(() => <TestDialog rootProps={{ defaultOpen: true }} />);
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();
        });
      });

      describe('controlled open', () => {
        it('follows the open prop', async () => {
          const [open, setOpen] = createSignal(false);
          render(() => <TestDialog rootProps={{ open: open() }} />);
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();

          setOpen(true);
          await settle();
          expect(screen.getByTestId('popup')).toBeInTheDocument();

          setOpen(false);
          await settle();
          expect(screen.queryByTestId('popup')).toBeNull();
        });
      });

      describe('prop: onOpenChange', () => {
        it('calls onOpenChange with the new open state', async () => {
          const handleOpenChange = vi.fn();
          const [open, setOpen] = createSignal(false);
          render(() => (
            <TestDialog
              rootProps={{
                open: open(),
                onOpenChange: (nextOpen, eventDetails) => {
                  handleOpenChange(nextOpen, eventDetails);
                  setOpen(nextOpen);
                },
              }}
            />
          ));
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(handleOpenChange).toHaveBeenCalledTimes(1);
          expect(handleOpenChange.mock.calls[0][0]).toBe(true);

          fireEvent.click(screen.getByTestId('close'));
          await settle();

          expect(handleOpenChange).toHaveBeenCalledTimes(2);
          expect(handleOpenChange.mock.calls[1][0]).toBe(false);
        });

        it('calls onOpenChange with the reason for change when clicked on trigger and close button', async () => {
          const handleOpenChange = vi.fn();
          render(() => <TestDialog rootProps={{ onOpenChange: handleOpenChange }} />);
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();
          fireEvent.click(screen.getByTestId('close'));
          await settle();

          expect(handleOpenChange).toHaveBeenCalledTimes(2);
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.triggerPress);
          expect(handleOpenChange.mock.calls[1][1].reason).toBe(REASONS.closePress);
        });

        it('calls onOpenChange with the reason for change when pressed Esc while the dialog is open', async () => {
          const handleOpenChange = vi.fn();
          render(() => (
            <TestDialog rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange }} />
          ));
          await settle();

          fireEvent.keyDown(document.body, { key: 'Escape' });
          await settle();

          expect(handleOpenChange).toHaveBeenCalledTimes(1);
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.escapeKey);
          expect(screen.queryByTestId('popup')).toBeNull();
        });

        it('calls onOpenChange with the reason for change when user clicks backdrop while the modal dialog is open', async () => {
          const handleOpenChange = vi.fn();
          render(() => (
            <TestDialog rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange }} />
          ));
          await settle();

          outsideMousePress(getInternalBackdrop()!);
          await settle();

          expect(handleOpenChange).toHaveBeenCalledTimes(1);
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
        });

        it('calls onOpenChange with the reason for change when user clicks outside while the non-modal dialog is open', async () => {
          const handleOpenChange = vi.fn();
          render(() => (
            <TestDialog
              rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange, modal: false }}
            />
          ));
          await settle();

          outsideMousePress(document.body);
          await settle();

          expect(handleOpenChange).toHaveBeenCalledTimes(1);
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
        });

        it('cancel() prevents opening while uncontrolled', async () => {
          render(() => (
            <TestDialog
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

        it('reports no trigger when closing with an initial trigger id that is not mounted', async () => {
          const handleOpenChange = vi.fn();
          const actionsRef = createRef<Dialog.Root.Actions>();

          await renderUpstream(() => (
            <Dialog.Root
              actionsRef={actionsRef}
              defaultOpen
              defaultTriggerId="missing-trigger"
              modal={false}
              onOpenChange={handleOpenChange}
            >
              <Dialog.Portal>
                <Dialog.Popup>Dialog</Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          ));

          await act(async () => {
            actionsRef.current?.close();
          });

          expect(handleOpenChange.mock.calls.length).toBe(1);
          expect(handleOpenChange.mock.calls[0][0]).toBe(false);
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.imperativeAction);
          expect(handleOpenChange.mock.calls[0][1].trigger).toBe(undefined);
        });

        describe.skipIf(isJSDOM)('clicks on user backdrop', () => {
          it('detects clicks on user backdrop', async () => {
            const handleOpenChange = vi.fn();

            const { user } = await renderUpstream(() => (
              <TestDialog
                rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange }}
                popupProps={{ style: { position: 'fixed', 'z-index': 10 } }}
                includeBackdrop
              />
            ));

            await user.click(screen.getByTestId('backdrop'));

            expect(handleOpenChange.mock.calls.length).toBe(1);
            expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
          });

          it('does not change open state on non-main button clicks', async () => {
            const handleOpenChange = vi.fn();

            const { user } = await renderUpstream(() => (
              <TestDialog
                rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange }}
                includeBackdrop
              />
            ));

            const backdrop = screen.getByTestId('backdrop');
            await user.pointer([{ target: backdrop }, { keys: '[MouseRight]', target: backdrop }]);

            expect(handleOpenChange.mock.calls.length).toBe(0);
          });
        });

        it('emits a single internal openchange when closing on Escape', async () => {
          const handleInternalOpenChange = vi.fn();
          const { user } = await renderUpstream(() => (
            <TestDialog
              rootProps={{ defaultOpen: true }}
              popupProps={{
                get children() {
                  return (
                    <>
                      <DialogOpenChangeSpy onOpenChange={handleInternalOpenChange} />
                      <p>Dialog content</p>
                      <Dialog.Close>Close</Dialog.Close>
                    </>
                  );
                },
              }}
            />
          ));

          await user.keyboard('[Escape]');
          await flushMicrotasks();

          expect(handleInternalOpenChange.mock.calls.length).toBe(1);
          expect(handleInternalOpenChange.mock.calls[0][0]).toMatchObject({
            open: false,
            reason: REASONS.escapeKey,
          });
        });

        it('does not emit internal openchange when an Escape close is canceled', async () => {
          const handleInternalOpenChange = vi.fn();
          const { user } = await renderUpstream(() => (
            <TestDialog
              rootProps={{
                defaultOpen: true,
                onOpenChange: (nextOpen, eventDetails) => {
                  if (!nextOpen) {
                    eventDetails.cancel();
                  }
                },
              }}
              popupProps={{
                get children() {
                  return (
                    <>
                      <DialogOpenChangeSpy onOpenChange={handleInternalOpenChange} />
                      <p>Dialog content</p>
                      <Dialog.Close>Close</Dialog.Close>
                    </>
                  );
                },
              }}
            />
          ));

          await user.keyboard('[Escape]');
          await flushMicrotasks();

          expect(screen.queryByRole('dialog')).not.toBe(null);
          expect(handleInternalOpenChange.mock.calls.length).toBe(0);
        });
      });

      describe('prop: modal', () => {
        it('should render an internal backdrop when `true`', async () => {
          render(() => <TestDialog rootProps={{ modal: true }} />);
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(getInternalBackdrop()).not.toBeNull();
        });

        it('should not render an internal backdrop when `false`', async () => {
          render(() => <TestDialog rootProps={{ modal: false }} />);
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();
          expect(getInternalBackdrop()).toBeNull();
        });

        it('does not render an internal backdrop when `trap-focus`', async () => {
          render(() => <TestDialog rootProps={{ modal: 'trap-focus' }} />);
          await settle();

          fireEvent.click(screen.getByTestId('trigger'));
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();
          expect(getInternalBackdrop()).toBeNull();
        });

        it('closes on outside press when `trap-focus`', async () => {
          render(() => <TestDialog rootProps={{ defaultOpen: true, modal: 'trap-focus' }} />);
          await settle();

          outsideMousePress(document.body);
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
        });

        it('makes other interactive elements on the page inert when a modal dialog is open', async () => {
          await renderUpstream(() => <TestDialog rootProps={{ defaultOpen: true, modal: true }} />);

          expect(screen.getByRole('presentation', { hidden: true })).not.toBe(null);
        });

        it('does not make other interactive elements on the page inert when a non-modal dialog is open', async () => {
          await renderUpstream(() => (
            <TestDialog rootProps={{ defaultOpen: true, modal: false }} />
          ));

          expect(screen.queryByRole('presentation')).toBe(null);
        });
      });

      describe('prop: disablePointerDismissal', () => {
        it('does not close the dialog when clicking outside if disablePointerDismissal=true', async () => {
          render(() => (
            <TestDialog rootProps={{ defaultOpen: true, disablePointerDismissal: true }} />
          ));
          await settle();

          outsideMousePress(getInternalBackdrop()!);
          await settle();

          expect(screen.getByTestId('popup')).toBeInTheDocument();
        });

        it('closes the dialog when clicking outside if disablePointerDismissal=false', async () => {
          render(() => (
            <TestDialog rootProps={{ defaultOpen: true, disablePointerDismissal: false }} />
          ));
          await settle();

          outsideMousePress(getInternalBackdrop()!);
          await settle();

          expect(screen.queryByTestId('popup')).toBeNull();
        });

        it.each([
          { disablePointerDismissal: true, expectDismissed: false, outcome: 'does not close' },
          { disablePointerDismissal: false, expectDismissed: true, outcome: 'closes' },
          { disablePointerDismissal: undefined, expectDismissed: true, outcome: 'closes' },
        ])(
          '$outcome the dialog when clicking outside if disablePointerDismissal=$disablePointerDismissal',
          async ({ disablePointerDismissal, expectDismissed }) => {
            const handleOpenChange = vi.fn();

            await renderUpstream(() => (
              <div data-testid="outside">
                <TestDialog
                  rootProps={{
                    defaultOpen: true,
                    onOpenChange: handleOpenChange,
                    disablePointerDismissal,
                    modal: false,
                  }}
                />
              </div>
            ));

            const outside = screen.getByTestId('outside');

            fireEvent.mouseDown(outside);
            fireEvent.click(outside);
            expect(handleOpenChange.mock.calls.length === 1).toBe(expectDismissed);
            expect(screen.queryByRole('dialog') === null).toBe(expectDismissed);
          },
        );
      });

      it('does not close on a right-button outside press', async () => {
        const handleOpenChange = vi.fn();
        render(() => (
          <TestDialog rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange }} />
        ));
        await settle();

        const backdrop = getInternalBackdrop()!;
        fireEvent.pointerDown(backdrop, { pointerType: 'mouse', button: 2 });
        fireEvent.mouseDown(backdrop, { button: 2 });
        fireEvent.mouseUp(backdrop, { button: 2 });
        fireEvent.click(backdrop, { detail: 1, button: 2 });
        await settle();

        expect(handleOpenChange).not.toHaveBeenCalled();
        expect(screen.getByTestId('popup')).toBeInTheDocument();
      });

      describe('prop: actionsRef', () => {
        it('closes the dialog when the `close` method is called', async () => {
          const actionsRef: { current: DialogRoot.Actions | null } = { current: null };
          const handleOpenChange = vi.fn();
          render(() => (
            <TestDialog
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
      });

      it('rewires dismiss interactions after closing and reopening', async () => {
        const { user } = await renderUpstream(() => <TestDialog rootProps={{ modal: false }} />);

        const trigger = screen.getByTestId('trigger');

        await user.click(trigger);
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null);
        });

        await user.keyboard('[Escape]');
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null);
        });

        await user.click(trigger);
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).not.toBe(null);
        });

        fireEvent.click(document.body);
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null);
        });
      });

      it('ARIA attributes', async () => {
        await renderUpstream(() => (
          <TestDialog
            rootProps={{ modal: false, open: true }}
            popupProps={{
              get children() {
                return (
                  <>
                    <Dialog.Title>title text</Dialog.Title>
                    <Dialog.Description>description text</Dialog.Description>
                  </>
                );
              },
            }}
            includeBackdrop
          />
        ));

        const popup = screen.queryByRole('dialog');
        expect(popup).not.toBe(null);

        expect(screen.getByText('title text').getAttribute('id')).toBe(
          popup?.getAttribute('aria-labelledby'),
        );
        expect(screen.getByText('description text').getAttribute('id')).toBe(
          popup?.getAttribute('aria-describedby'),
        );
      });

      it('keeps accessible names and descriptions in sync when label parts change', async () => {
        function DynamicLabels() {
          const [phase, setPhase] = createSignal(0);

          return (
            <>
              <Show when={phase() < 2 ? phase() + 1 : undefined} keyed>
                {(step) => (
                  <>
                    <Dialog.Title>Title {step}</Dialog.Title>
                    <Dialog.Description>Description {step}</Dialog.Description>
                  </>
                )}
              </Show>
              <button onClick={() => setPhase((value) => value + 1)}>Change labels</button>
            </>
          );
        }

        const { user } = await renderUpstream(() => (
          <TestDialog
            rootProps={{ modal: false, open: true }}
            popupProps={{
              get children() {
                return <DynamicLabels />;
              },
            }}
          />
        ));

        const popup = screen.getByRole('dialog');
        const firstTitleId = screen.getByText('Title 1').getAttribute('id');
        const firstDescriptionId = screen.getByText('Description 1').getAttribute('id');

        expect(popup.getAttribute('aria-labelledby')).toBe(firstTitleId);
        expect(popup.getAttribute('aria-describedby')).toBe(firstDescriptionId);

        await user.click(screen.getByRole('button', { name: 'Change labels' }));

        const secondTitleId = screen.getByText('Title 2').getAttribute('id');
        const secondDescriptionId = screen.getByText('Description 2').getAttribute('id');

        await waitFor(() => {
          expect(popup.getAttribute('aria-labelledby')).toBe(secondTitleId);
        });
        await waitFor(() => {
          expect(popup.getAttribute('aria-describedby')).toBe(secondDescriptionId);
        });
        expect(secondTitleId).not.toBe(firstTitleId);
        expect(secondDescriptionId).not.toBe(firstDescriptionId);

        await user.click(screen.getByRole('button', { name: 'Change labels' }));

        await waitFor(() => {
          expect(popup).not.toHaveAttribute('aria-labelledby');
        });
        await waitFor(() => {
          expect(popup).not.toHaveAttribute('aria-describedby');
        });
      });

      describe('outside press event with backdrops', () => {
        it('uses intentional outside press with user backdrop (mouse): closes on click, not on mousedown', async () => {
          const handleOpenChange = vi.fn();

          await renderUpstream(() => (
            <TestDialog
              rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange, modal: false }}
              includeBackdrop
            />
          ));

          const backdrop = screen.getByTestId('backdrop');

          fireEvent.mouseDown(backdrop);
          expect(screen.queryByRole('dialog')).not.toBe(null);
          expect(handleOpenChange.mock.calls.length).toBe(0);

          fireEvent.click(backdrop);
          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
          expect(handleOpenChange.mock.calls.length).toBe(1);
        });

        it('uses intentional outside press with internal backdrop (modal=true): closes on click, not on mousedown', async () => {
          const handleOpenChange = vi.fn();

          await renderUpstream(() => (
            <TestDialog
              rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange, modal: true }}
            />
          ));

          const internalBackdrop = screen.getByRole('presentation', { hidden: true });

          fireEvent.mouseDown(internalBackdrop);
          expect(screen.queryByRole('dialog')).not.toBe(null);
          expect(handleOpenChange.mock.calls.length).toBe(0);

          fireEvent.click(internalBackdrop);
          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
          expect(handleOpenChange.mock.calls.length).toBe(1);
        });

        it('closing via intentional outside press with user backdrop (modal=true): works when portaled into a shadow DOM', async () => {
          const handleOpenChange = vi.fn();

          const container = document.body.appendChild(document.createElement('div'));
          const shadowRoot = container.attachShadow({ mode: 'open' });

          await renderUpstream(() => (
            <TestDialog
              rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange, modal: true }}
              portalProps={{ container: shadowRoot }}
              includeBackdrop
            />
          ));

          const backdrop = shadowRoot.querySelector('[data-testid="backdrop"]') as HTMLElement;

          fireEvent.click(backdrop);
          await waitFor(() => {
            expect(shadowRoot.querySelector('[role="dialog"]')).toBe(null);
          });
          expect(handleOpenChange.mock.calls.length).toBe(1);
        });

        it('closing via outside press: works when clicking another element inside the same shadow root', async () => {
          const handleOpenChange = vi.fn();

          const host = document.body.appendChild(document.createElement('div'));
          const shadowRoot = host.attachShadow({ mode: 'open' });
          const container = document.createElement('div');
          shadowRoot.appendChild(container);

          try {
            await renderUpstream(
              () => (
                <>
                  <button data-testid="outside">Outside</button>
                  <TestDialog
                    rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange, modal: false }}
                    portalProps={{ container: shadowRoot }}
                  />
                </>
              ),
              { container },
            );

            const outsideButton = shadowRoot.querySelector(
              '[data-testid="outside"]',
            ) as HTMLElement;

            fireEvent.click(outsideButton);

            await waitFor(() => {
              expect(shadowRoot.querySelector('[role="dialog"]')).toBe(null);
            });

            expect(handleOpenChange.mock.calls.length).toBe(1);
            expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
          } finally {
            await act(async () => {
              host.remove();
            });
          }
        });

        it('closes when the outside press targets the document', async () => {
          const handleOpenChange = vi.fn();

          await renderUpstream(() => (
            <TestDialog
              rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange, modal: true }}
            />
          ));

          fireEvent.click(document);

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
          expect(handleOpenChange.mock.calls.length).toBe(1);
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
        });

        it('suppresses only the click of a press that starts inside and ends on the document', async () => {
          const handleOpenChange = vi.fn();

          await renderUpstream(() => (
            <TestDialog
              rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange, modal: true }}
            />
          ));

          const popup = screen.getByTestId('popup');

          fireEvent.pointerDown(popup, { pointerType: 'mouse', button: 0 });
          fireEvent.mouseDown(popup, { button: 0 });
          fireEvent.pointerUp(document, { pointerType: 'mouse', button: 0 });
          fireEvent.mouseUp(document, { button: 0 });
          fireEvent.click(document);
          await flushMicrotasks();

          expect(screen.queryByRole('dialog')).not.toBe(null);
          expect(handleOpenChange.mock.calls.length).toBe(0);

          fireEvent.pointerDown(document, { pointerType: 'mouse', button: 0 });
          fireEvent.mouseDown(document, { button: 0 });
          fireEvent.pointerUp(document, { pointerType: 'mouse', button: 0 });
          fireEvent.mouseUp(document, { button: 0 });
          fireEvent.click(document);

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
          expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
        });

        it('closing via outside press: works when clicking outside the shadow root', async () => {
          const handleOpenChange = vi.fn();

          const host = document.body.appendChild(document.createElement('div'));
          const shadowRoot = host.attachShadow({ mode: 'open' });
          const container = document.createElement('div');
          shadowRoot.appendChild(container);

          try {
            await renderUpstream(
              () => (
                <TestDialog
                  rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange, modal: false }}
                  portalProps={{ container: shadowRoot }}
                />
              ),
              { container },
            );

            fireEvent.click(document.body);

            await waitFor(() => {
              expect(shadowRoot.querySelector('[role="dialog"]')).toBe(null);
            });

            expect(handleOpenChange.mock.calls.length).toBe(1);
            expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
          } finally {
            await act(async () => {
              host.remove();
            });
          }
        });

        it('closing via outside press: works for a modal dialog when clicking outside the shadow root', async () => {
          const handleOpenChange = vi.fn();

          const host = document.body.appendChild(document.createElement('div'));
          const shadowRoot = host.attachShadow({ mode: 'open' });
          const container = document.createElement('div');
          shadowRoot.appendChild(container);

          try {
            await renderUpstream(
              () => (
                <TestDialog
                  rootProps={{ defaultOpen: true, onOpenChange: handleOpenChange, modal: true }}
                  portalProps={{ container: shadowRoot }}
                />
              ),
              { container },
            );

            fireEvent.click(document.body);

            await waitFor(() => {
              expect(shadowRoot.querySelector('[role="dialog"]')).toBe(null);
            });

            expect(handleOpenChange.mock.calls.length).toBe(1);
            expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
          } finally {
            await act(async () => {
              host.remove();
            });
          }
        });
      });

      it.skipIf(isJSDOM)('waits for the exit transition to finish before unmounting', async () => {
        const css = `
    .dialog {
      opacity: 0;
      transition: opacity 200ms;
    }
    .dialog[data-open] {
      opacity: 1;
    }
  `;

        globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

        const notifyTransitionEnd = vi.fn();

        function TransitionTest(props: { open: boolean }) {
          return (
            <>
              <style>{css}</style>
              <TestDialog
                rootProps={{ open: props.open, modal: false }}
                portalProps={{ keepMounted: true }}
                popupProps={{
                  className: 'dialog',
                  onTransitionEnd: notifyTransitionEnd,
                  children: null,
                }}
              />
            </>
          );
        }

        const { setProps } = await renderWithProps(renderUpstream, TransitionTest, { open: true });

        await setProps({ open: false });
        expect(screen.queryByRole('dialog')).not.toBe(null);

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null);
        });

        expect(notifyTransitionEnd.mock.calls.length).toBe(1);
      });

      it('does not dismiss previous modal dialog when clicking new modal dialog', async () => {
        function App() {
          const [openNested, setOpenNested] = createSignal(false, { ownedWrite: true });
          const [openNested2, setOpenNested2] = createSignal(false, { ownedWrite: true });

          return (
            <div>
              <TestDialog
                triggerProps={{ children: 'Open base' }}
                popupProps={{
                  get children() {
                    return <button onClick={() => setOpenNested(true)}>Open nested 1</button>;
                  },
                }}
              />
              <TestDialog
                rootProps={{ open: openNested(), onOpenChange: setOpenNested }}
                popupProps={{
                  get children() {
                    return <button onClick={() => setOpenNested2(true)}>Open nested 2</button>;
                  },
                }}
              />
              <TestDialog
                rootProps={{ open: openNested2(), onOpenChange: setOpenNested2 }}
                popupProps={{ children: 'Final nested' }}
              />
            </div>
          );
        }

        const { user } = await renderUpstream(() => <App />);

        const trigger = screen.getByRole('button', { name: 'Open base' });
        await user.click(trigger);

        const nestedButton1 = screen.getByRole('button', { name: 'Open nested 1' });
        await user.click(nestedButton1);

        const nestedButton2 = screen.getByRole('button', { name: 'Open nested 2' });
        await user.click(nestedButton2);

        const finalDialog = screen.getByText('Final nested');

        expect(finalDialog).not.toBe(null);
      });

      it('dismisses non-nested dialogs one by one', async () => {
        function App() {
          const [openNested, setOpenNested] = createSignal(false, { ownedWrite: true });
          const [openNested2, setOpenNested2] = createSignal(false, { ownedWrite: true });

          return (
            <div>
              <TestDialog
                triggerProps={{ children: 'Open base' }}
                popupProps={
                  {
                    'data-testid': 'level-1',
                    get children() {
                      return <button onClick={() => setOpenNested(true)}>Open nested 1</button>;
                    },
                  } as Dialog.Popup.Props
                }
              />
              <TestDialog
                rootProps={{ open: openNested(), onOpenChange: setOpenNested }}
                popupProps={
                  {
                    'data-testid': 'level-2',
                    get children() {
                      return <button onClick={() => setOpenNested2(true)}>Open nested 2</button>;
                    },
                  } as Dialog.Popup.Props
                }
              />
              <TestDialog
                rootProps={{ open: openNested2(), onOpenChange: setOpenNested2 }}
                popupProps={
                  { 'data-testid': 'level-3', children: 'Final nested' } as Dialog.Popup.Props
                }
              />
            </div>
          );
        }

        await renderUpstream(() => <App />);

        const trigger = screen.getByRole('button', { name: 'Open base' });
        fireEvent.click(trigger);

        const nestedButton1 = screen.getByRole('button', { name: 'Open nested 1' });
        fireEvent.click(nestedButton1);

        const nestedButton2 = screen.getByRole('button', { name: 'Open nested 2' });
        fireEvent.click(nestedButton2);

        const backdrops = Array.from(document.querySelectorAll('[role="presentation"]'));
        fireEvent.click(backdrops[backdrops.length - 1]);

        await waitFor(() => {
          expect(screen.queryByTestId('level-3')).toBe(null);
        });

        expect(screen.getByTestId('level-2')).toBeInTheDocument();
        expect(screen.getByTestId('level-1')).toBeInTheDocument();

        fireEvent.click(backdrops[backdrops.length - 2]);

        await waitFor(() => {
          expect(screen.queryByTestId('level-2')).toBe(null);
        });

        expect(screen.getByTestId('level-1')).toBeInTheDocument();

        fireEvent.click(backdrops[backdrops.length - 3]);

        await waitFor(() => {
          expect(screen.queryByTestId('level-1')).toBe(null);
        });
      });

      describe.skipIf(isJSDOM)('nested popups', () => {
        it('should not dismiss the dialog when dismissing outside a nested modal menu', async () => {
          const { user } = await renderUpstream(() => (
            <TestDialog
              popupProps={{
                get children() {
                  return (
                    <Menu.Root>
                      <Menu.Trigger>Open menu</Menu.Trigger>
                      <Menu.Portal>
                        <Menu.Positioner data-testid="menu-positioner">
                          <Menu.Popup>
                            <Menu.Item>Item</Menu.Item>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.Root>
                  );
                },
              }}
            />
          ));

          const dialogTrigger = screen.getByRole('button', { name: 'Open' });
          await user.click(dialogTrigger);

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBe(null);
          });

          const menuTrigger = screen.getByRole('button', { name: 'Open menu' });

          await user.click(menuTrigger);

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null);
          });

          const menuPositioner = screen.getByTestId('menu-positioner');
          const menuInternalBackdrop = menuPositioner.previousElementSibling as HTMLElement;

          await user.click(menuInternalBackdrop);

          await waitFor(() => {
            expect(screen.queryByRole('menu')).toBe(null);
          });
          await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBe(null);
          });

          const dialogPopup = screen.getByTestId('popup');
          const dialogInternalBackdrop = dialogPopup.previousElementSibling
            ?.previousElementSibling as HTMLElement;

          await user.click(dialogInternalBackdrop);

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
        });

        it('should not dismiss the dialog when dismissing outside a nested select popup', async () => {
          const { user } = await renderUpstream(() => (
            <TestDialog
              popupProps={{
                get children() {
                  return (
                    <Select.Root>
                      <Select.Trigger data-testid="select-trigger">Open select</Select.Trigger>
                      <Select.Portal>
                        <Select.Positioner data-testid="select-positioner">
                          <Select.Popup>
                            <Select.Item>Item</Select.Item>
                          </Select.Popup>
                        </Select.Positioner>
                      </Select.Portal>
                    </Select.Root>
                  );
                },
              }}
            />
          ));

          const dialogTrigger = screen.getByRole('button', { name: 'Open' });
          await user.click(dialogTrigger);

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBe(null);
          });

          const selectTrigger = screen.getByTestId('select-trigger');

          await user.click(selectTrigger);

          await waitFor(() => {
            expect(screen.queryByRole('listbox')).not.toBe(null);
          });

          const selectPositioner = screen.getByTestId('select-positioner');
          const selectInternalBackdrop = selectPositioner.previousElementSibling as HTMLElement;

          await user.click(selectInternalBackdrop);

          await waitFor(() => {
            expect(screen.queryByRole('listbox')).toBe(null);
          });
          await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBe(null);
          });

          const dialogPopup = screen.getByTestId('popup');
          const dialogInternalBackdrop = dialogPopup.previousElementSibling
            ?.previousElementSibling as HTMLElement;

          await user.click(dialogInternalBackdrop);

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
        });

        it('should not close the parent menu when Escape is pressed in a nested dialog', async () => {
          const { user } = await renderUpstream(() => (
            <Menu.Root>
              <Menu.Trigger>Open menu</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <TestDialog
                      triggerProps={{ children: 'Open dialog' }}
                      triggerWrapper={(trigger) => (
                        <Menu.Item
                          closeOnClick={false}
                          render={(props) => trigger(props as Dialog.Trigger.Props)}
                          nativeButton
                        />
                      )}
                    ></TestDialog>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          ));

          const menuTrigger = screen.getByRole('button', { name: 'Open menu' });
          await user.click(menuTrigger);

          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null);
          });

          const dialogTrigger = screen.getByRole('menuitem', { name: 'Open dialog' });
          await user.click(dialogTrigger);

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBe(null);
          });

          await user.keyboard('[Escape]');

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
          await waitFor(() => {
            expect(screen.queryByRole('menu')).not.toBe(null);
          });
        });
      });

      describe.skipIf(isJSDOM)('pointerdown removal', () => {
        it('moves focus to the popup when a focused child is removed on pointerdown and outside press still dismisses', async () => {
          function Test() {
            const [showButton, setShowButton] = createSignal(true, { ownedWrite: true });
            return (
              <TestDialog
                rootProps={{ defaultOpen: true, modal: 'trap-focus' }}
                popupProps={{
                  get children() {
                    return (
                      showButton() && (
                        <button data-testid="remove" onPointerDown={() => setShowButton(false)}>
                          Remove on pointer down
                        </button>
                      )
                    );
                  },
                }}
              />
            );
          }

          const { user } = await renderUpstream(() => <Test />);

          const removeButton = screen.getByTestId('remove');
          await waitFor(() => {
            expect(removeButton).toHaveFocus();
          });
          fireEvent.pointerDown(removeButton);

          const popup = screen.getByTestId('popup');
          await waitFor(() => {
            expect(popup).toHaveFocus();
          });

          await user.click(document.body);

          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
        });

        it('dismisses on first outside click after NumberField scrub interaction (pointer lock path)', async () => {
          const originalRequestPointerLock = Element.prototype.requestPointerLock;
          const requestPointerLockSpy = vi.fn(() => Promise.resolve());

          try {
            Element.prototype.requestPointerLock =
              requestPointerLockSpy as typeof originalRequestPointerLock;

            await renderUpstream(() => (
              <ContainedTriggerDialog
                rootProps={{ defaultOpen: true, modal: false }}
                popupProps={{
                  get children() {
                    return (
                      <NumberField.Root defaultValue={100}>
                        <NumberField.ScrubArea data-testid="scrub-area">
                          <span>Amount</span>
                        </NumberField.ScrubArea>
                        <NumberField.Input aria-label="Amount" />
                      </NumberField.Root>
                    );
                  },
                }}
              />
            ));

            const scrubArea = screen.getByTestId('scrub-area');

            fireEvent.pointerDown(scrubArea, { pointerType: 'mouse', button: 0 });
            fireEvent.mouseDown(scrubArea, { button: 0 });
            fireEvent.pointerUp(document.body, { pointerType: 'mouse', button: 0 });
            fireEvent.mouseUp(document.body, { button: 0 });
            // The compatibility click is suppressed for the rest of the pointerup task.
            await wait(0);

            fireEvent.click(document.body);

            await waitFor(() => {
              expect(screen.queryByRole('dialog')).toBe(null);
            });
            expect(requestPointerLockSpy.mock.calls.length).toBe(1);
          } finally {
            Element.prototype.requestPointerLock = originalRequestPointerLock;
          }
        });
      });

      describe.skipIf(isJSDOM)('prop: onOpenChangeComplete', () => {
        it('waits for a restarted enter animation to finish', async () => {
          globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

          const onOpenChangeComplete = vi.fn();

          function Test() {
            const style = `
            @keyframes test-enter-a {
              from {
                opacity: 0;
              }
            }

            @keyframes test-enter-b {
              from {
                opacity: 0;
              }
            }

            .animation-test-indicator.animation-a[data-open] {
              animation: test-enter-a 50ms linear;
            }

            .animation-test-indicator.animation-b[data-open] {
              animation: test-enter-b 50ms linear;
            }
          `;

            const [open, setOpen] = createSignal(false, { ownedWrite: true });
            const [variant, setVariant] = createSignal<'a' | 'b'>('a');

            return (
              <div>
                <style>{style}</style>
                <button onClick={() => setOpen(true)}>Open externally</button>
                <button onClick={() => setVariant((v) => (v === 'a' ? 'b' : 'a'))}>
                  Swap animation
                </button>
                <TestDialog
                  rootProps={{
                    get open() {
                      return open();
                    },
                    onOpenChange: setOpen,
                    onOpenChangeComplete,
                  }}
                  popupProps={{
                    className: `animation-test-indicator animation-${variant()}`,
                  }}
                />
              </div>
            );
          }

          const { user } = await renderUpstream(() => <Test />);

          const openButton = screen.getByText('Open externally');
          await user.click(openButton);

          const popup = screen.getByTestId('popup');
          await waitFor(() => {
            expect(popup.getAnimations().length).not.toBe(0);
          });

          const swapButton = screen.getByText('Swap animation');
          await user.click(swapButton);

          await flushMicrotasks();
          expect(onOpenChangeComplete.mock.calls.length).toBe(0);

          await waitFor(() => {
            expect(onOpenChangeComplete.mock.calls.length).toBe(1);
          });
          expect(onOpenChangeComplete.mock.calls[0][0]).toBe(true);
        });

        it('does not get called on open when dismissed during the enter animation', async () => {
          globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

          const onOpenChangeComplete = vi.fn();

          function Test() {
            const style = `
            .animation-test-indicator {
              opacity: 0;
              transition: opacity 200ms linear;
            }

            .animation-test-indicator[data-open] {
              opacity: 1;
            }

            .animation-test-indicator[data-open][data-starting-style] {
              opacity: 0;
            }

            .animation-test-indicator[data-ending-style] {
              opacity: 0;
            }
          `;

            const [open, setOpen] = createSignal(false, { ownedWrite: true });

            return (
              <div>
                <style>{style}</style>
                <button onClick={() => setOpen(true)}>Open externally</button>
                <TestDialog
                  rootProps={{
                    get open() {
                      return open();
                    },
                    onOpenChange: setOpen,
                    onOpenChangeComplete,
                  }}
                  popupProps={{
                    className: 'animation-test-indicator',
                  }}
                />
              </div>
            );
          }

          const { user } = await renderUpstream(() => <Test />);

          const openButton = screen.getByText('Open externally');
          await user.click(openButton);

          await waitFor(() => {
            expect(screen.queryByTestId('popup')).not.toBe(null);
          });

          const popup = screen.getByTestId('popup');
          await waitFor(() => {
            // A running animation implies at least one animation exists.
            expect(popup.getAnimations().some((anim) => anim.playState !== 'finished')).toBe(true);
          });

          await user.click(document.body);

          await waitFor(() => {
            expect(screen.queryByTestId('popup')).toBe(null);
          });

          expect(onOpenChangeComplete.mock.calls.length).toBe(1);
          expect(onOpenChangeComplete.mock.calls[0][0]).toBe(false);
        });
      });
    },
  );

  describe('nested dialogs', () => {
    function NestedDialogs(props: { keepNestedMounted?: boolean }): JSX.Element {
      return (
        <Dialog.Root>
          <Dialog.Trigger data-testid="parent-trigger">Open parent</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-popup">
              <Dialog.Root>
                <Dialog.Trigger data-testid="nested-trigger">Open nested</Dialog.Trigger>
                <Dialog.Portal keepMounted={props.keepNestedMounted}>
                  <Dialog.Popup data-testid="nested-popup">
                    <Dialog.Close data-testid="nested-close">Close nested</Dialog.Close>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
              <Dialog.Close data-testid="parent-close">Close parent</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      );
    }

    it('marks the nested popup with data-nested and the parent with data-nested-dialog-open', async () => {
      render(() => <NestedDialogs />);
      await settle();

      fireEvent.click(screen.getByTestId('parent-trigger'));
      await settle();

      const parentPopup = screen.getByTestId('parent-popup');
      expect(parentPopup).not.toHaveAttribute('data-nested');
      expect(parentPopup).not.toHaveAttribute('data-nested-dialog-open');

      fireEvent.click(screen.getByTestId('nested-trigger'));
      await settle();

      const nestedPopup = screen.getByTestId('nested-popup');
      expect(nestedPopup).toHaveAttribute('data-nested');
      await waitFor(() => {
        expect(parentPopup).toHaveAttribute('data-nested-dialog-open');
      });
    });

    it('provides the number of open nested dialogs as a CSS variable', async () => {
      render(() => <NestedDialogs />);
      await settle();

      fireEvent.click(screen.getByTestId('parent-trigger'));
      await settle();

      const parentPopup = screen.getByTestId('parent-popup');
      expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('0');

      fireEvent.click(screen.getByTestId('nested-trigger'));
      await settle();

      await waitFor(() => {
        expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('1');
      });

      fireEvent.click(screen.getByTestId('nested-close'));
      await settle();

      await waitFor(() => {
        expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('0');
      });
    });

    it('closes only the topmost dialog on Escape', async () => {
      render(() => <NestedDialogs />);
      await settle();

      fireEvent.click(screen.getByTestId('parent-trigger'));
      await settle();
      fireEvent.click(screen.getByTestId('nested-trigger'));
      await settle();

      expect(screen.getByTestId('nested-popup')).toBeInTheDocument();

      fireEvent.keyDown(document.body, { key: 'Escape' });
      await settle();

      expect(screen.queryByTestId('nested-popup')).toBeNull();
      expect(screen.getByTestId('parent-popup')).toBeInTheDocument();

      fireEvent.keyDown(document.body, { key: 'Escape' });
      await settle();

      expect(screen.queryByTestId('parent-popup')).toBeNull();
    });
  });

  describe('scroll lock', () => {
    beforeEach(async () => {
      // Allow the previous dialog's deferred unlock to finish before setting up the page.
      await wait(10);
      // Vitest's browser shell already hides overflow. Start each case with an unlocked page.
      const elements = [document.documentElement, document.body];
      const originals = elements.map((element) => ({
        overflow: element.style.overflow,
        overflowX: element.style.overflowX,
        overflowY: element.style.overflowY,
      }));
      elements.forEach((element) => {
        Object.assign(element.style, { overflow: 'auto', overflowX: 'auto', overflowY: 'auto' });
      });
      onTestFinished(() => {
        elements.forEach((element, index) => Object.assign(element.style, originals[index]));
      });
    });

    function isScrollLocked() {
      // Overlay and stable-gutter scrollbars do not need the inset-scrollbar data attribute.
      return [document.documentElement, document.body].some(
        (element) => getComputedStyle(element).overflowY === 'hidden',
      );
    }

    it('locks page scroll while a modal dialog is open and releases it on close', async () => {
      expect(isScrollLocked()).toBe(false);
      render(() => <ContainedTriggerDialog />);
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      await waitFor(() => {
        expect(isScrollLocked()).toBe(true);
      });

      fireEvent.click(screen.getByTestId('close'));
      await settle();

      await wait(10);
      expect(isScrollLocked()).toBe(false);
    });

    it('does not lock page scroll for non-modal dialogs', async () => {
      render(() => <ContainedTriggerDialog rootProps={{ modal: false }} />);
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();
      // Wait past the scroll locker's deferred 0ms lock.
      await wait(10);

      expect(isScrollLocked()).toBe(false);
    });

    it('does not lock page scroll for trap-focus dialogs', async () => {
      render(() => <ContainedTriggerDialog rootProps={{ modal: 'trap-focus' }} />);
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();
      await wait(10);

      expect(isScrollLocked()).toBe(false);
    });
  });

  it.skipIf(isJSDOM || !platform.engine.blink)(
    'ignores a native click whose pointerdown opened the dialog',
    async () => {
      const { cdp } = await import('vitest/browser');
      const openChangeSpy = vi.fn();
      const documentClicks: MouseEvent[] = [];

      function App() {
        const [open, setOpen] = createSignal(false, { ownedWrite: true });

        return (
          <>
            <button type="button" onPointerDown={() => setOpen(true)}>
              Open
            </button>
            <Dialog.Root
              open={open()}
              onOpenChange={(nextOpen, eventDetails) => {
                openChangeSpy(nextOpen, eventDetails.reason);
                setOpen(nextOpen);
              }}
            >
              <Dialog.Portal>
                <Dialog.Backdrop
                  data-testid="backdrop"
                  style={{ position: 'fixed', inset: '0px' }}
                />
                <Dialog.Popup data-testid="popup">Dialog</Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </>
        );
      }

      await renderUpstream(() => <App />);

      const openButton = screen.getByRole('button', { name: 'Open' });
      const frame = window.frameElement as HTMLIFrameElement | null;
      const frameRect = frame?.getBoundingClientRect();
      const buttonRect = openButton.getBoundingClientRect();
      const buttonCenter = {
        x:
          (frameRect?.left ?? 0) +
          (frame?.clientLeft ?? 0) +
          buttonRect.left +
          buttonRect.width / 2,
        y: (frameRect?.top ?? 0) + (frame?.clientTop ?? 0) + buttonRect.top + buttonRect.height / 2,
      };
      const session = cdp() as CDPSession;

      function recordClick(event: MouseEvent) {
        documentClicks.push(event);
      }

      document.addEventListener('click', recordClick, true);

      try {
        await act(async () => {
          await session.send('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            ...buttonCenter,
          });
          await session.send('Input.dispatchMouseEvent', {
            type: 'mousePressed',
            ...buttonCenter,
            button: 'left',
            buttons: 1,
            clickCount: 1,
          });
        });

        await waitFor(() => {
          expect(screen.queryByTestId('popup')).not.toBe(null);
        });

        await act(async () => {
          await session.send('Input.dispatchMouseEvent', {
            type: 'mouseReleased',
            ...buttonCenter,
            button: 'left',
            buttons: 0,
            clickCount: 1,
          });
        });

        // The browser synthesizes the gesture's click asynchronously after
        // the release; wait for it instead of sleeping a fixed amount.
        await waitFor(() => {
          expect(documentClicks.some((event) => event.isTrusted)).toBe(true);
        });

        const trustedClick = documentClicks.find((event) => event.isTrusted);
        expect(trustedClick?.target).not.toBe(openButton);
        // The click must land outside the popup subtree so it is evaluated as
        // an outside press; a click inside the popup would be ignored for a
        // different reason and stop covering the press-observed guard.
        expect(screen.getByTestId('popup').contains(trustedClick?.target as Node)).toBe(false);
        expect(screen.queryByTestId('popup')).not.toBe(null);
        expect(openChangeSpy).not.toHaveBeenCalledWith(false, REASONS.outsidePress);

        // The guard must only suppress the gesture that opened the dialog. A
        // fresh press observed while open still dismisses — without this the
        // suite would stay green if the press were never recorded for trusted
        // input at all.
        await act(async () => {
          await session.send('Input.dispatchMouseEvent', {
            type: 'mousePressed',
            ...buttonCenter,
            button: 'left',
            buttons: 1,
            clickCount: 1,
          });
          await session.send('Input.dispatchMouseEvent', {
            type: 'mouseReleased',
            ...buttonCenter,
            button: 'left',
            buttons: 0,
            clickCount: 1,
          });
        });

        await waitFor(() => {
          expect(screen.queryByTestId('popup')).toBe(null);
        });
        expect(openChangeSpy).toHaveBeenCalledWith(false, REASONS.outsidePress);
      } finally {
        document.removeEventListener('click', recordClick, true);
      }
    },
  );

  it('reports nested drawer counts before passive effects', async () => {
    const childStore = new DialogStore(
      {
        open: true,
        mounted: true,
        modal: false,
        disablePointerDismissal: false,
      },
      undefined,
    );
    const parentStore = new DialogStore(undefined, undefined);
    let mountPassiveEffectFlushed = false;
    let teardownPassiveEffectFlushed = false;
    let mountedBeforePassiveEffect: boolean | null = null;
    let unmountedBeforePassiveEffect: boolean | null = null;
    let phase: 'mount' | 'teardown' = 'mount';

    Object.assign(parentStore.context, {
      onNestedDialogOpen(dialogCount: number, drawerCount: number) {
        if (drawerCount > 0 && mountedBeforePassiveEffect === null) {
          mountedBeforePassiveEffect = !mountPassiveEffectFlushed;
        }
        if (
          phase === 'teardown' &&
          dialogCount === 0 &&
          drawerCount === 0 &&
          unmountedBeforePassiveEffect === null
        ) {
          unmountedBeforePassiveEffect = !teardownPassiveEffectFlushed;
        }
      },
    });

    function PassiveEffectBoundary() {
      createRenderEffect(
        () => true,
        () => () => {
          teardownPassiveEffectFlushed = false;
        },
      );
      createEffect(
        () => true,
        () => {
          mountPassiveEffectFlushed = true;
          return () => {
            teardownPassiveEffectFlushed = true;
          };
        },
      );
      return null;
    }

    const { unmount } = await renderUpstream(() => (
      <>
        <PassiveEffectBoundary />
        <DialogInteractions
          store={childStore}
          parentContext={parentStore.context}
          enabled
          isDrawer
        />
      </>
    ));

    expect(mountedBeforePassiveEffect).toBe(true);

    phase = 'teardown';
    await act(async () => {
      unmount();
    });

    expect(unmountedBeforePassiveEffect).toBe(true);
  });

  it('keeps trigger ownership when another trigger mounts while open', async () => {
    function Test() {
      const [showSecondTrigger, setShowSecondTrigger] = createSignal(false, { ownedWrite: true });

      return (
        <Dialog.Root modal={false}>
          <Dialog.Trigger id="trigger-1">Trigger 1</Dialog.Trigger>
          {showSecondTrigger() && <Dialog.Trigger id="trigger-2">Trigger 2</Dialog.Trigger>}
          <Dialog.Portal>
            <Dialog.Popup>
              <button onClick={() => setShowSecondTrigger(true)}>Mount trigger 2</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      );
    }

    const { user } = await renderUpstream(() => <Test />);
    const trigger1 = screen.getByRole('button', { name: 'Trigger 1' });

    await user.click(trigger1);

    const popup = await screen.findByRole('dialog');
    const trigger1Controls = trigger1.getAttribute('aria-controls');

    expect(trigger1Controls).toBe(popup.getAttribute('id'));

    await user.click(screen.getByRole('button', { name: 'Mount trigger 2' }));

    const trigger2 = screen.getByRole('button', { name: 'Trigger 2' });
    expect(trigger1).toHaveAttribute('aria-expanded', 'true');
    expect(trigger1.getAttribute('aria-controls')).toBe(trigger1Controls);
    expect(trigger2).toHaveAttribute('aria-expanded', 'false');
    expect(trigger2).not.toHaveAttribute('aria-controls');
  });

  it('does not close on a right-button outside press', async () => {
    const handleOpenChange = vi.fn();

    await renderUpstream(() => (
      <div>
        <button data-testid="outside">Outside</button>
        <Dialog.Root defaultOpen modal="trap-focus" onOpenChange={handleOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup>Dialog</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ));

    fireEvent.pointerDown(screen.getByTestId('outside'), {
      bubbles: true,
      button: 2,
      pointerType: 'mouse',
    });

    await flushMicrotasks();

    expect(screen.getByRole('dialog')).not.toBe(null);
    expect(handleOpenChange.mock.calls.length).toBe(0);
  });

  it('closes one sibling dialog per Escape press when several open together', async () => {
    function SiblingDialog(props: { name: string }) {
      return (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid={props.name}>
              <Dialog.Close>Close {props.name}</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      );
    }

    const { user } = await renderUpstream(() => (
      <>
        <SiblingDialog name="a" />
        <SiblingDialog name="b" />
        <SiblingDialog name="c" />
      </>
    ));

    await user.keyboard('[Escape]');
    await waitFor(() => {
      expect(screen.queryByTestId('c')).toBe(null);
    });
    expect(screen.queryByTestId('b')).not.toBe(null);

    await user.keyboard('[Escape]');
    await waitFor(() => {
      expect(screen.queryByTestId('b')).toBe(null);
    });
    expect(screen.queryByTestId('a')).not.toBe(null);

    await user.keyboard('[Escape]');
    await waitFor(() => {
      expect(screen.queryByTestId('a')).toBe(null);
    });
  });

  it('closes the newest sibling dialog on Escape after an older one remounts its popup', async () => {
    function Test(props: { popupKey: number }) {
      return (
        <>
          <Dialog.Root defaultOpen>
            <Dialog.Portal>
              <Show when={props.popupKey + 1} keyed>
                {(key) => (
                  <Dialog.Popup initialFocus={false} data-testid="a" data-popup-key={key} />
                )}
              </Show>
            </Dialog.Portal>
          </Dialog.Root>
          <Dialog.Root defaultOpen>
            <Dialog.Portal>
              <Dialog.Popup initialFocus={false} data-testid="b" />
            </Dialog.Portal>
          </Dialog.Root>
        </>
      );
    }

    // Neither popup takes focus, so the remount can't move it and Escape reaches the document.
    const { setProps, user } = await renderWithProps(renderUpstream, Test, { popupKey: 0 });
    const popupA = screen.getByTestId('a');

    await setProps({ popupKey: 1 });
    expect(screen.getByTestId('a')).not.toBe(popupA);
    expect(document.activeElement).toBe(document.body);

    await user.keyboard('[Escape]');

    await waitFor(() => {
      expect(screen.queryByTestId('b')).toBe(null);
    });
    expect(screen.queryByTestId('a')).not.toBe(null);
  });

  it('closes a popover opened during a nested dialog, not the parent, on Escape after the nested dialog closes', async () => {
    const onPopoverOpenChange = vi.fn();

    // The parent dialog stops handling Escape while its nested dialog is open.
    function Test(props: { nestedOpen: boolean; popoverOpen: boolean }) {
      return (
        <>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup initialFocus={false} data-testid="parent">
                <Dialog.Root open={props.nestedOpen} modal={false}>
                  <Dialog.Portal>
                    <Dialog.Popup initialFocus={false} data-testid="nested" />
                  </Dialog.Portal>
                </Dialog.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
          <Popover.Root open={props.popoverOpen} onOpenChange={onPopoverOpenChange}>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup initialFocus={false} data-testid="popover" />
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </>
      );
    }

    const { setProps, user } = await renderWithProps(renderUpstream, Test, {
      nestedOpen: true,
      popoverOpen: false,
    });
    expect(screen.getByTestId('nested')).not.toBe(null);

    await setProps({ nestedOpen: true, popoverOpen: true });
    expect(screen.getByTestId('popover')).not.toBe(null);

    await setProps({ nestedOpen: false, popoverOpen: true });
    await waitFor(() => {
      expect(screen.queryByTestId('nested')).toBe(null);
    });
    expect(document.activeElement).toBe(document.body);

    await user.keyboard('[Escape]');

    expect(onPopoverOpenChange.mock.calls.length).toBe(1);
    expect(onPopoverOpenChange.mock.calls[0][0]).toBe(false);
    expect(onPopoverOpenChange.mock.calls[0][1].reason).toBe(REASONS.escapeKey);
    expect(screen.queryByTestId('parent')).not.toBe(null);
  });

  describe('closed shadow root', () => {
    let host: HTMLElement;
    let shadowRoot: ShadowRoot;
    let container: HTMLElement;

    beforeEach(() => {
      host = document.body.appendChild(document.createElement('div'));
      shadowRoot = host.attachShadow({ mode: 'closed' });
      container = shadowRoot.appendChild(document.createElement('div'));
    });

    afterEach(async () => {
      await act(async () => {
        host.remove();
      });
    });

    async function query(testId: string) {
      const selector = `[data-testid="${testId}"]`;
      return waitFor(() => {
        const element = shadowRoot.querySelector(selector) ?? document.querySelector(selector);
        expect(element, testId).not.toBe(null);
        return element as HTMLElement;
      });
    }

    async function click(testId: string) {
      const element = await query(testId);
      // Flush at the shadow boundary before the event reaches the host.
      const flushClick = () => flush();
      shadowRoot.addEventListener('click', flushClick);
      try {
        element.click();
      } finally {
        shadowRoot.removeEventListener('click', flushClick);
      }
      await flushMicrotasks();
    }

    type PortalContainer = 'shadow root' | 'body' | undefined;

    const resolveContainer = (target: PortalContainer) =>
      target && { 'shadow root': shadowRoot, body: document.body }[target];

    const nestedKinds = [
      {
        name: 'modal dialog',
        modal: true,
        render: (portalContainer: ShadowRoot | HTMLElement | undefined) => (
          <Dialog.Root>
            <Dialog.Trigger data-testid="open-nested">Open nested</Dialog.Trigger>
            <Dialog.Portal container={portalContainer}>
              <Dialog.Backdrop />
              <Dialog.Popup data-testid="nested">
                <Dialog.Close data-testid="close-nested">Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ),
      },
      {
        name: 'non-modal dialog',
        modal: false,
        render: (portalContainer: ShadowRoot | HTMLElement | undefined) => (
          <Dialog.Root modal={false}>
            <Dialog.Trigger data-testid="open-nested">Open nested</Dialog.Trigger>
            <Dialog.Portal container={portalContainer}>
              <Dialog.Popup data-testid="nested">
                <Dialog.Close data-testid="close-nested">Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ),
      },
      {
        name: 'alert dialog',
        modal: true,
        render: (portalContainer: ShadowRoot | HTMLElement | undefined) => (
          <AlertDialog.Root>
            <AlertDialog.Trigger data-testid="open-nested">Open nested</AlertDialog.Trigger>
            <AlertDialog.Portal container={portalContainer}>
              <AlertDialog.Backdrop />
              <AlertDialog.Popup data-testid="nested">
                <AlertDialog.Close data-testid="close-nested">Close</AlertDialog.Close>
              </AlertDialog.Popup>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        ),
      },
    ];

    // `undefined` means the portal's default: the parent portal's node, else the body.
    const portalSetups: Array<{ outer: PortalContainer; nested: PortalContainer }> = [
      { outer: 'shadow root', nested: undefined },
      { outer: 'shadow root', nested: 'shadow root' },
      { outer: 'shadow root', nested: 'body' },
      { outer: undefined, nested: undefined },
      { outer: undefined, nested: 'shadow root' },
    ];

    describe.for(nestedKinds)('nested $name', (nestedKind) => {
      it.for(portalSetups)(
        'keeps the parent open on close (outer: $outer, nested: $nested)',
        async ({ outer, nested }) => {
          const handleOpenChange = vi.fn();

          await renderUpstream(
            () => (
              <Dialog.Root defaultOpen modal={nestedKind.modal} onOpenChange={handleOpenChange}>
                <Dialog.Portal container={resolveContainer(outer)}>
                  {nestedKind.modal && <Dialog.Backdrop />}
                  <Dialog.Popup data-testid="outer">
                    {nestedKind.render(resolveContainer(nested))}
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            ),
            { container },
          );

          await click('open-nested');
          await query('nested');

          await click('close-nested');

          expect(await query('outer')).not.toBe(null);
          expect(shadowRoot.querySelector('[data-testid="nested"]')).toBe(null);
          expect(document.querySelector('[data-testid="nested"]')).toBe(null);
          expect(handleOpenChange).not.toHaveBeenCalled();
        },
      );
    });

    it('still dismisses on a press outside the popup', async () => {
      const handleOpenChange = vi.fn();

      await renderUpstream(
        () => (
          <>
            <div data-testid="outside">Outside</div>
            <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
              <Dialog.Portal container={shadowRoot}>
                <Dialog.Popup data-testid="outer" />
              </Dialog.Portal>
            </Dialog.Root>
          </>
        ),
        { container },
      );

      await query('outer');
      await click('outside');

      expect(shadowRoot.querySelector('[data-testid="outer"]')).toBe(null);
      expect(handleOpenChange.mock.calls.length).toBe(1);
      expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
    });
  });

  describe.skipIf(isJSDOM)('touch outside press', () => {
    function createTouch(
      target: EventTarget,
      point: { clientX: number; clientY: number },
      identifier = 1,
    ) {
      return new Touch({ identifier, target, ...point });
    }

    // Simulates a finger tapping outside the dialog: a `touchstart`, a small
    // (~6px) `touchmove` that marks the press as a dismiss without crossing the
    // 10px threshold that would dismiss during the move itself, and a `touchend`
    // whose lifted point is reported in `changedTouches` (`touches` is empty),
    // mirroring real browsers.
    function tapOutside(element: HTMLElement) {
      const start = { clientX: 50, clientY: 50 };
      const end = { clientX: 50, clientY: 56 };

      fireEvent.touchStart(element, {
        bubbles: true,
        touches: [createTouch(element, start)],
      });

      fireEvent.touchMove(element, {
        bubbles: true,
        touches: [createTouch(element, end)],
      });

      fireEvent.touchEnd(element, {
        bubbles: true,
        changedTouches: [createTouch(element, end)],
      });
    }

    async function expectClosesOnTouchTapOutside(modal: false | 'trap-focus') {
      const handleOpenChange = vi.fn();

      await renderUpstream(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Dialog.Root defaultOpen modal={modal} onOpenChange={handleOpenChange}>
            <Dialog.Portal>
              <Dialog.Popup>Dialog</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ));

      expect(screen.queryByRole('dialog')).not.toBe(null);

      tapOutside(screen.getByTestId('outside'));

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null);
      });
      expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
    }

    it('closes a non-modal dialog without a backdrop', async () => {
      await expectClosesOnTouchTapOutside(false);
    });

    it('closes a trap-focus dialog without a backdrop', async () => {
      await expectClosesOnTouchTapOutside('trap-focus');
    });

    it('does not close when another touch is still active on touchend', async () => {
      const handleOpenChange = vi.fn();

      await renderUpstream(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
            <Dialog.Portal>
              <Dialog.Popup>Dialog</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ));

      const outside = screen.getByTestId('outside');
      const touch1Start = createTouch(outside, { clientX: 50, clientY: 50 });
      const touch2Start = createTouch(outside, { clientX: 70, clientY: 70 });
      const touch1End = createTouch(outside, { clientX: 50, clientY: 56 });

      fireEvent.touchStart(outside, {
        bubbles: true,
        touches: [touch1Start, touch2Start],
      });

      fireEvent.touchMove(outside, {
        bubbles: true,
        touches: [touch1End, touch2Start],
      });

      fireEvent.touchEnd(outside, {
        bubbles: true,
        changedTouches: [touch1End],
        touches: [touch2Start],
      });

      await flushMicrotasks();

      expect(screen.queryByRole('dialog')).not.toBe(null);
      expect(handleOpenChange.mock.calls.length).toBe(0);
    });

    it('does not close when two touches are lifted simultaneously on touchend', async () => {
      const handleOpenChange = vi.fn();

      await renderUpstream(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
            <Dialog.Portal>
              <Dialog.Popup>Dialog</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ));

      const outside = screen.getByTestId('outside');
      const touch1Start = createTouch(outside, { clientX: 50, clientY: 50 });
      const touch2Start = createTouch(outside, { clientX: 70, clientY: 70 });
      const touch1End = createTouch(outside, { clientX: 50, clientY: 56 });
      const touch2End = createTouch(outside, { clientX: 70, clientY: 76 });

      fireEvent.touchStart(outside, {
        bubbles: true,
        touches: [touch1Start, touch2Start],
      });

      fireEvent.touchMove(outside, {
        bubbles: true,
        touches: [touch1End, touch2End],
      });

      fireEvent.touchEnd(outside, {
        bubbles: true,
        changedTouches: [touch1End, touch2End],
        touches: [],
      });

      await flushMicrotasks();

      expect(screen.queryByRole('dialog')).not.toBe(null);
      expect(handleOpenChange.mock.calls.length).toBe(0);
    });

    it('does not close when multiple touches move past the drag dismissal threshold', async () => {
      const handleOpenChange = vi.fn();

      await renderUpstream(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
            <Dialog.Portal>
              <Dialog.Popup>Dialog</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ));

      const outside = screen.getByTestId('outside');
      const touch1Start = createTouch(outside, { clientX: 50, clientY: 50 });
      const touch2Start = createTouch(outside, { clientX: 70, clientY: 70 }, 2);
      const touch1Move = createTouch(outside, { clientX: 50, clientY: 70 });
      const touch2Move = createTouch(outside, { clientX: 70, clientY: 90 }, 2);

      fireEvent.touchStart(outside, {
        bubbles: true,
        touches: [touch1Start, touch2Start],
      });

      fireEvent.touchMove(outside, {
        bubbles: true,
        touches: [touch1Move, touch2Move],
      });

      await flushMicrotasks();

      expect(screen.queryByRole('dialog')).not.toBe(null);
      expect(handleOpenChange.mock.calls.length).toBe(0);
    });

    it('closes as soon as a single touch moves past the drag dismissal threshold', async () => {
      const handleOpenChange = vi.fn();

      await renderUpstream(() => (
        <div>
          <button data-testid="outside">Outside</button>
          <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
            <Dialog.Portal>
              <Dialog.Popup>Dialog</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ));

      const outside = screen.getByTestId('outside');
      const touchStart = createTouch(outside, { clientX: 50, clientY: 50 });
      const touchMove = createTouch(outside, { clientX: 50, clientY: 70 });

      fireEvent.touchStart(outside, {
        bubbles: true,
        touches: [touchStart],
      });

      fireEvent.touchMove(outside, {
        bubbles: true,
        touches: [touchMove],
      });

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null);
      });
      expect(handleOpenChange.mock.calls.length).toBe(1);
      expect(handleOpenChange.mock.calls[0][1].reason).toBe(REASONS.outsidePress);
    });
  });

  describe('external scroll lock handoff', () => {
    afterEach(() => {
      document.documentElement.removeAttribute('style');
      document.body.removeAttribute('style');
      document.body.removeAttribute('data-scroll-locked');
    });

    // Each entry reproduces a real third-party locker's exact DOM mechanism. Their cleanup is
    // deferred past our own deferred lock, which is what an exit animation does in practice.
    describe.skipIf(isJSDOM)('when a third-party overlay is still unlocking', () => {
      describe.for([
        {
          name: 'react-remove-scroll, via an attribute and a stylesheet',
          lock: () => {
            const style = document.createElement('style');
            style.textContent = 'body[data-scroll-locked]{overflow:hidden!important;}';
            document.head.appendChild(style);
            document.body.setAttribute('data-scroll-locked', '1');
            return () => {
              style.remove();
              document.body.removeAttribute('data-scroll-locked');
            };
          },
        },
        {
          name: 'silk-hq, via the <body> overflow shorthand',
          lock: () => {
            document.body.style.setProperty('overflow', 'hidden');
            return () => document.body.style.removeProperty('overflow');
          },
        },
        {
          name: 'Ariakit, via <html> overflow longhands',
          lock: () => {
            const { style } = document.documentElement;
            style.setProperty('scrollbar-gutter', 'stable');
            style.setProperty('overflow-x', 'hidden');
            style.setProperty('overflow-y', 'hidden');
            return () => {
              style.removeProperty('scrollbar-gutter');
              style.removeProperty('overflow-x');
              style.removeProperty('overflow-y');
            };
          },
        },
      ])('$name', ({ lock }) => {
        it('keeps the page locked until it takes over, and unlocks on close', async () => {
          function App() {
            const [open, setOpen] = createSignal(false, { ownedWrite: true });
            const timeout = useTimeout();

            return (
              <>
                <button
                  onClick={() => {
                    timeout.start(200, lock());
                    setOpen(true);
                  }}
                >
                  Open dialog
                </button>
                <Dialog.Root open={open()} onOpenChange={(nextOpen) => setOpen(nextOpen)}>
                  <Dialog.Portal>
                    <Dialog.Popup>
                      <Dialog.Close>Close dialog</Dialog.Close>
                    </Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </>
            );
          }

          await renderUpstream(() => <App />);
          expect(`initial: ${isPageLocked()}`).toBe('initial: false');

          fireEvent.click(screen.getByRole('button', { name: 'Open dialog' }));
          await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBe(null);
          });

          // Spans the external unlock at 200ms: there must be no gap where the page scrolls.
          for (const at of [0, 120, 260, 400]) {
            // eslint-disable-next-line no-await-in-loop
            await act(async () => {
              await wait(at === 0 ? 0 : 140);
            });
            expect(`t${at}: ${isPageLocked()}`).toBe(`t${at}: true`);
          }

          fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
          await waitFor(() => {
            expect(`after close: ${isPageLocked()}`).toBe('after close: false');
          });
        });
      });
    });

    it('locks immediately when an external <body> lock cannot affect the page', async () => {
      // <html> owns the viewport scroll, so `overflow: hidden` on <body> leaves the page
      // scrollable and must not be mistaken for an effective lock.
      document.documentElement.style.overflowY = 'scroll';
      document.body.style.overflowY = 'hidden';

      await renderUpstream(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close>Close dialog</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      // Flush the scroll locker's deferred lock, scheduled on a 0ms timeout.
      await act(async () => {
        await wait(0);
      });

      expect(hasOwnScrollLock(document)).toBe(true);

      fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
      await waitFor(() => {
        expect(hasOwnScrollLock(document)).toBe(false);
      });
    });
  });

  it.skipIf(isJSDOM)(
    'returns focus to the menu trigger when a detached dialog trigger unmounts',
    async () => {
      function MenuDialog() {
        const dialogHandle = Dialog.createHandle();

        return (
          <>
            <Menu.Root>
              <Menu.Trigger>Open menu</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Item
                      render={(props) => (
                        <Dialog.Trigger
                          {...(props as Dialog.Trigger.Props)}
                          handle={dialogHandle}
                        />
                      )}
                      nativeButton
                    >
                      Open dialog
                    </Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>

            <Dialog.Root handle={dialogHandle}>
              <Dialog.Portal>
                <Dialog.Popup>Dialog content</Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </>
        );
      }

      const { user } = await renderUpstream(() => <MenuDialog />);

      const menuTrigger = screen.getByRole('button', { name: 'Open menu' });
      await user.click(menuTrigger);

      const menu = await screen.findByRole('menu');
      await waitFor(() => {
        expect(menu).toHaveFocus();
      });

      const dialogTrigger = await screen.findByRole('menuitem', { name: 'Open dialog' });
      await user.click(dialogTrigger);

      await screen.findByRole('dialog');
      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBe(null);
      });

      await user.keyboard('[Escape]');

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null);
      });
      await waitFor(() => {
        expect(menuTrigger).toHaveFocus();
      });
    },
  );

  it.skipIf(isJSDOM)(
    'keeps focus trapped when dialog content contains a non-scrollable scroll area',
    async () => {
      const { user } = await renderUpstream(() => (
        <div>
          <button data-testid="outside-before">Outside before</button>
          <ContainedTriggerDialog
            rootProps={{ defaultOpen: true, modal: 'trap-focus' }}
            popupProps={{
              get children() {
                return (
                  <ScrollArea.Root style={{ width: '200px', height: '200px' }}>
                    <ScrollArea.Viewport
                      data-testid="viewport"
                      style={{ width: '100%', height: '100%' }}
                    >
                      <div style={{ width: '100px', height: '100px' }}>Non-scrollable content</div>
                    </ScrollArea.Viewport>
                  </ScrollArea.Root>
                );
              },
            }}
            omitTrigger
          />
          <button data-testid="outside-after">Outside after</button>
        </div>
      ));

      const popup = screen.getByRole('dialog');
      const outsideBefore = screen.getByTestId('outside-before');
      const outsideAfter = screen.getByTestId('outside-after');

      await waitFor(() => {
        expect(popup.contains(document.activeElement)).toBe(true);
      });

      await user.keyboard('[Tab]');
      expect(popup.contains(document.activeElement)).toBe(true);

      await user.keyboard('[Tab]');
      expect(popup.contains(document.activeElement)).toBe(true);

      await user.keyboard('[ShiftLeft>][Tab][/ShiftLeft]');
      expect(popup.contains(document.activeElement)).toBe(true);

      expect(outsideBefore).not.toHaveFocus();
      expect(outsideAfter).not.toHaveFocus();
    },
  );

  it.skipIf(isJSDOM)(
    'returns focus into the dialog when a close confirmation opened by an outside press closes',
    async () => {
      function App() {
        const [open, setOpen] = createSignal(false, { ownedWrite: true });
        const [confirmationOpen, setConfirmationOpen] = createSignal(false, { ownedWrite: true });
        const [value, setValue] = createSignal('');

        return (
          <Dialog.Root
            open={open()}
            onOpenChange={(nextOpen, eventDetails) => {
              if (!nextOpen && value()) {
                eventDetails.cancel();
                setConfirmationOpen(true);
                return;
              }
              setOpen(nextOpen);
            }}
          >
            <Dialog.Trigger data-testid="trigger">Tweet</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop data-testid="backdrop" />
              <Dialog.Popup>
                <textarea
                  data-testid="textarea"
                  value={value()}
                  onChange={(event) => setValue(event.target.value)}
                />
              </Dialog.Popup>
            </Dialog.Portal>
            <AlertDialog.Root open={confirmationOpen()} onOpenChange={setConfirmationOpen}>
              <AlertDialog.Portal>
                <AlertDialog.Popup>
                  <AlertDialog.Close data-testid="go-back">Go back</AlertDialog.Close>
                </AlertDialog.Popup>
              </AlertDialog.Portal>
            </AlertDialog.Root>
          </Dialog.Root>
        );
      }

      const { user } = await renderUpstream(() => <App />);

      await user.click(screen.getByTestId('trigger'));
      await screen.findByRole('dialog');

      const textarea = screen.getByTestId('textarea');
      await user.click(textarea);
      await user.keyboard('x');
      expect(textarea).toHaveFocus();

      // Pressing the backdrop moves focus to the body before the close is
      // canceled and the confirmation dialog opens.
      await user.click(screen.getByTestId('backdrop'));

      const goBack = await screen.findByTestId('go-back');
      await waitFor(() => {
        expect(goBack).toHaveFocus();
      });

      await user.keyboard('[Enter]');

      await waitFor(() => {
        expect(screen.queryByTestId('go-back')).toBe(null);
      });
      await waitFor(() => {
        expect(textarea).toHaveFocus();
      });
    },
  );

  it.skipIf(isJSDOM)(
    'does not leak a non-modal popup field into an unrelated dialog return focus',
    async () => {
      function App() {
        const [confirmationOpen, setConfirmationOpen] = createSignal(false, { ownedWrite: true });

        return (
          <>
            {/* Clicking this non-focusable surface blurs the field to the body and
                opens the confirmation while the body is focused. */}
            <div
              data-testid="surface"
              onClick={() => setConfirmationOpen(true)}
              style={{ width: '100px', height: '100px' }}
            >
              surface
            </div>

            {/* A non-modal dialog held open (controlled, no `onOpenChange`). Its field
                blurs to the body on the outside press, but because it is non-modal it
                must not feed the shared focus stack. */}
            <Dialog.Root open modal={false}>
              <Dialog.Portal>
                <Dialog.Popup>
                  <textarea data-testid="nonmodal-field" />
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>

            <AlertDialog.Root open={confirmationOpen()} onOpenChange={setConfirmationOpen}>
              <AlertDialog.Portal>
                <AlertDialog.Popup>
                  <AlertDialog.Close data-testid="go-back">Go back</AlertDialog.Close>
                </AlertDialog.Popup>
              </AlertDialog.Portal>
            </AlertDialog.Root>
          </>
        );
      }

      const { user } = await renderUpstream(() => <App />);

      const field = screen.getByTestId('nonmodal-field');
      await user.click(field);
      expect(field).toHaveFocus();

      // Blur the field to the body and open the confirmation while it is focused.
      await user.click(screen.getByTestId('surface'));

      const goBack = await screen.findByTestId('go-back');
      await waitFor(() => {
        expect(goBack).toHaveFocus();
      });

      await user.keyboard('[Enter]');

      await waitFor(() => {
        expect(screen.queryByTestId('go-back')).toBe(null);
      });

      // The modal gate keeps the non-modal field out of the shared stack, so the
      // confirmation must not restore focus into the unrelated dialog.
      await flushMicrotasks();
      expect(field).not.toHaveFocus();
    },
  );
});

dialogRootSharedTests({ parts: Dialog, popupRole: 'dialog', render: createRenderer().render });

popupConformanceTests({
  createComponent: (props) => (
    <Dialog.Root {...props.root}>
      <Dialog.Trigger {...props.trigger}>Open dialog</Dialog.Trigger>
      <Dialog.Portal {...props.portal}>
        <Dialog.Popup {...props.popup}>Dialog</Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  ),
  render: createRenderer().render,
  triggerMouseAction: 'click',
  expectedPopupRole: 'dialog',
});

// The viewport takes its overflow from <html>, falling back to <body> when <html> doesn't
// establish its own scroll container. Whichever one propagates decides if the user can scroll.
function isPageLocked() {
  const html = document.documentElement;
  const { overflow, overflowX, overflowY } = getComputedStyle(html);
  const htmlScrolls = /auto|scroll|overlay|hidden|clip/.test(overflow + overflowY + overflowX);
  return /hidden|clip/.test(getComputedStyle(htmlScrolls ? html : document.body).overflowY);
}

// When <html> is the viewport scroller, Base UI hides its overflow to lock the page. An external
// <body> lock never touches <html>, so this distinguishes a lock Base UI applied itself from one
// it is still waiting to take over.
function hasOwnScrollLock(doc: Document) {
  return doc.documentElement.style.overflowX === 'hidden';
}

function DialogOpenChangeSpy(props: {
  onOpenChange: (details: { open: boolean; reason: string | null | undefined }) => void;
}) {
  const store = useDialogRootContext();
  const handleOpenChange = (details: { open: boolean; reason: string | null | undefined }) =>
    props.onOpenChange(details);
  store.context.events.on('openChange', handleOpenChange);
  void onCleanup(() => store.context.events.off('openChange', handleOpenChange));
  return null;
}
