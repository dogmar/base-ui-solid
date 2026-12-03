import {
  renderWithProps,
  popupConformanceTests,
  createRenderer,
  flushMicrotasks,
} from '#test-utils';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRenderEffect, createSignal, flush } from 'solid-js';

import type { JSX } from '@solidjs/web';

import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';

import userEvent from '@testing-library/user-event';

import { PreviewCard } from '..';

import type { PreviewCardRoot } from './PreviewCardRoot';

import type { PreviewCardTrigger } from '../trigger/PreviewCardTrigger';

import { CLOSE_DELAY, OPEN_DELAY } from '../utils/constants';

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

interface TestPreviewCardProps {
  rootProps?: PreviewCardRoot.Props | undefined;
  triggerProps?: PreviewCardTrigger.Props | undefined;
  keepMounted?: boolean | undefined;
}

function ContainedTriggerPreviewCard(props: TestPreviewCardProps): JSX.Element {
  return (
    <PreviewCard.Root {...(props.rootProps ?? {})}>
      <PreviewCard.Trigger href="#" data-testid="trigger" {...(props.triggerProps ?? {})}>
        Link
      </PreviewCard.Trigger>
      <PreviewCard.Portal keepMounted={props.keepMounted}>
        <PreviewCard.Positioner data-testid="positioner">
          <PreviewCard.Popup data-testid="popup">Content</PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}

function DetachedTriggerPreviewCard(props: TestPreviewCardProps): JSX.Element {
  const previewCardHandle = PreviewCard.createHandle();

  return (
    <>
      <PreviewCard.Trigger
        href="#"
        data-testid="trigger"
        handle={previewCardHandle}
        {...(props.triggerProps ?? {})}
      >
        Link
      </PreviewCard.Trigger>
      <PreviewCard.Root handle={previewCardHandle} {...(props.rootProps ?? {})}>
        <PreviewCard.Portal keepMounted={props.keepMounted}>
          <PreviewCard.Positioner data-testid="positioner">
            <PreviewCard.Popup data-testid="popup">Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    </>
  );
}

function MultipleDetachedTriggersPreviewCard(props: TestPreviewCardProps): JSX.Element {
  const previewCardHandle = PreviewCard.createHandle();

  return (
    <>
      <PreviewCard.Trigger
        href="#"
        data-testid="trigger"
        handle={previewCardHandle}
        {...(props.triggerProps ?? {})}
      >
        Link
      </PreviewCard.Trigger>
      <PreviewCard.Trigger href="#" data-testid="trigger-2" handle={previewCardHandle}>
        Another link
      </PreviewCard.Trigger>
      <PreviewCard.Root handle={previewCardHandle} {...(props.rootProps ?? {})}>
        <PreviewCard.Portal keepMounted={props.keepMounted}>
          <PreviewCard.Positioner data-testid="positioner">
            <PreviewCard.Popup data-testid="popup">Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    </>
  );
}

function hoverTrigger(trigger: Element) {
  fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
  fireEvent.mouseEnter(trigger);
  fireEvent.mouseMove(trigger);
}

describe('<PreviewCard.Root />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe.for([
    { name: 'contained triggers', Component: ContainedTriggerPreviewCard },
    { name: 'detached triggers', Component: DetachedTriggerPreviewCard },
    { name: 'multiple detached triggers', Component: MultipleDetachedTriggersPreviewCard },
  ])('when using $name', ({ Component: TestPreviewCard }) => {
    describe('uncontrolled open', () => {
      it('should open when the trigger is hovered', async () => {
        render(() => <TestPreviewCard />);
        await settle();

        const trigger = screen.getByTestId('trigger');

        hoverTrigger(trigger);

        await tick(OPEN_DELAY);

        expect(screen.queryByText('Content')).not.toBe(null);
      });

      it('should close when the trigger is unhovered', async () => {
        render(() => <TestPreviewCard />);
        await settle();

        const trigger = screen.getByTestId('trigger');

        hoverTrigger(trigger);

        await tick(OPEN_DELAY);

        expect(screen.queryByText('Content')).not.toBe(null);

        fireEvent.mouseLeave(trigger);
        await settle();

        expect(screen.queryByText('Content')).not.toBe(null);

        await tick(CLOSE_DELAY);

        expect(screen.queryByText('Content')).toBe(null);
      });

      it('should open when the trigger is focused', async () => {
        render(() => <TestPreviewCard />);
        await settle();

        const trigger = screen.getByTestId('trigger') as HTMLElement;

        trigger.focus();
        await tick(OPEN_DELAY);

        expect(screen.queryByText('Content')).not.toBe(null);
      });

      it('should close when the trigger is blurred', async () => {
        render(() => <TestPreviewCard />);
        await settle();

        const trigger = screen.getByTestId('trigger') as HTMLElement;

        trigger.focus();
        await tick(OPEN_DELAY);

        expect(screen.queryByText('Content')).not.toBe(null);

        trigger.blur();
        await tick(CLOSE_DELAY);

        expect(screen.queryByText('Content')).toBe(null);
      });
    });

    describe('controlled open', () => {
      it('should call onOpenChange when the open state changes', async () => {
        const handleChange = vi.fn();

        function App() {
          const [open, setOpen] = createSignal(false, { ownedWrite: true });

          return (
            <TestPreviewCard
              rootProps={{
                get open() {
                  return open();
                },
                onOpenChange: (nextOpen, eventDetails) => {
                  handleChange(open(), eventDetails.reason);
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

        hoverTrigger(trigger);

        await tick(OPEN_DELAY);

        expect(screen.queryByText('Content')).not.toBe(null);

        fireEvent.mouseLeave(trigger);
        await tick(CLOSE_DELAY);

        expect(screen.queryByText('Content')).toBe(null);
        expect(handleChange.mock.calls.length).toBe(2);
        expect(handleChange.mock.calls[0][0]).toBe(false);
        expect(handleChange.mock.calls[0][1]).toBe(REASONS.triggerHover);
        expect(handleChange.mock.calls[1][0]).toBe(true);
        expect(handleChange.mock.calls[1][1]).toBe(REASONS.triggerHover);
      });

      it('should not call onOpenChange when the open state does not change', async () => {
        const handleChange = vi.fn();

        function App() {
          const [open, setOpen] = createSignal(false, { ownedWrite: true });

          return (
            <TestPreviewCard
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

        const trigger = screen.getByTestId('trigger');

        hoverTrigger(trigger);

        await tick(OPEN_DELAY);

        expect(screen.queryByText('Content')).not.toBe(null);
        expect(handleChange.mock.calls.length).toBe(1);
        expect(handleChange.mock.calls[0][0]).toBe(false);
      });
    });

    describe('prop: defaultOpen', () => {
      it('should open when the component is rendered', async () => {
        render(() => <TestPreviewCard rootProps={{ defaultOpen: true }} />);
        await settle();

        expect(screen.queryByText('Content')).not.toBe(null);
      });

      it('should not open when the component is rendered and open is controlled', async () => {
        render(() => <TestPreviewCard rootProps={{ defaultOpen: true, open: false }} />);
        await settle();

        expect(screen.queryByText('Content')).toBe(null);
      });

      it('should not close when the component is rendered and open is controlled', async () => {
        render(() => <TestPreviewCard rootProps={{ defaultOpen: true, open: true }} />);
        await settle();

        expect(screen.queryByText('Content')).not.toBe(null);
      });

      it('should remain uncontrolled', async () => {
        render(() => <TestPreviewCard rootProps={{ defaultOpen: true }} />);
        await settle();

        expect(screen.queryByText('Content')).not.toBe(null);

        const trigger = screen.getByTestId('trigger');

        fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
        fireEvent.mouseEnter(trigger);
        fireEvent.mouseMove(trigger);
        fireEvent.mouseLeave(trigger);

        await tick(CLOSE_DELAY);

        expect(screen.queryByText('Content')).toBe(null);
      });

      it('closes when the trigger is unhovered after opening by default', async () => {
        await renderUpstream(() => (
          <TestPreviewCard
            rootProps={{
              defaultOpen: true,
            }}
          />
        ));

        expect(screen.getByText('Content')).not.toBe(null);

        const trigger = screen.getByRole('link', { name: 'Link' });

        fireEvent.mouseLeave(trigger);

        await flushMicrotasks();

        await tick(CLOSE_DELAY);

        expect(screen.queryByText('Content')).toBe(null);
      });

      it('does not close after hovering out of a popup opened without trigger hover', async () => {
        await renderUpstream(() => (
          <TestPreviewCard
            rootProps={{
              defaultOpen: true,
            }}
          />
        ));

        expect(screen.getByText('Content')).not.toBe(null);

        const positioner = screen.getByTestId('positioner');

        fireEvent.mouseEnter(positioner);
        fireEvent.mouseLeave(positioner);

        await flushMicrotasks();

        await tick(CLOSE_DELAY);
        await flushMicrotasks();

        expect(screen.getByText('Content')).not.toBe(null);
      });
    });

    describe('prop: delay', () => {
      it('should open after the custom delay', async () => {
        render(() => <TestPreviewCard triggerProps={{ delay: 100 }} />);
        await settle();

        const trigger = screen.getByTestId('trigger');

        hoverTrigger(trigger);
        await settle();

        expect(screen.queryByText('Content')).toBe(null);

        await tick(100);

        expect(screen.queryByText('Content')).not.toBe(null);
      });

      it('should open after delay with rest type by default', async () => {
        await renderUpstream(() => <TestPreviewCard triggerProps={{ delay: 100 }} />);

        const trigger = screen.getByRole('link', { name: 'Link' });

        fireEvent.mouseEnter(trigger);
        fireEvent.mouseMove(trigger);

        await flushMicrotasks();

        expect(screen.queryByText('Content')).toBe(null);

        await tick(100);

        await flushMicrotasks();

        expect(screen.getByText('Content')).not.toBe(null);
      });
    });

    describe('prop: closeDelay', () => {
      it('should close after the custom delay', async () => {
        render(() => <TestPreviewCard triggerProps={{ closeDelay: 100 }} />);
        await settle();

        const trigger = screen.getByTestId('trigger');

        hoverTrigger(trigger);
        await tick(OPEN_DELAY);

        expect(screen.queryByText('Content')).not.toBe(null);

        fireEvent.mouseLeave(trigger);
        await settle();

        expect(screen.queryByText('Content')).not.toBe(null);

        await tick(100);

        expect(screen.queryByText('Content')).toBe(null);
      });

      it('should close after delay', async () => {
        await renderUpstream(() => <TestPreviewCard triggerProps={{ closeDelay: 100 }} />);

        const trigger = screen.getByRole('link', { name: 'Link' });

        fireEvent.mouseEnter(trigger);
        fireEvent.mouseMove(trigger);

        await tick(OPEN_DELAY);

        await flushMicrotasks();

        expect(screen.getByText('Content')).not.toBe(null);

        fireEvent.mouseLeave(trigger);

        expect(screen.getByText('Content')).not.toBe(null);

        await tick(100);

        expect(screen.queryByText('Content')).toBe(null);
      });
    });

    describe('BaseUIChangeEventDetails', () => {
      it('onOpenChange cancel() prevents opening while uncontrolled', async () => {
        render(() => (
          <TestPreviewCard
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
        await tick(0);

        expect(screen.queryByText('Content')).toBe(null);
      });
    });

    describe('dismissal', () => {
      it('should close when Escape is pressed', async () => {
        const onOpenChange = vi.fn();
        render(() => <TestPreviewCard rootProps={{ defaultOpen: true, onOpenChange }} />);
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

      it('reopens on hover after Escape closes it', async () => {
        render(() => <TestPreviewCard triggerProps={{ delay: 0 }} />);
        await settle();

        const trigger = screen.getByTestId('trigger');

        hoverTrigger(trigger);
        await tick(0);

        expect(screen.queryByText('Content')).not.toBe(null);

        fireEvent.keyDown(document.body, { key: 'Escape' });
        await settle();

        expect(screen.queryByText('Content')).toBe(null);

        fireEvent.mouseLeave(trigger);
        await tick(CLOSE_DELAY);

        hoverTrigger(trigger);
        await tick(OPEN_DELAY);

        expect(screen.queryByText('Content')).not.toBe(null);
      });
    });

    describe('prop: actionsRef', () => {
      it('unmounts the preview card when the `unmount` method is called', async () => {
        const actionsRef: { current: PreviewCardRoot.Actions | null } = { current: null };

        render(() => (
          <TestPreviewCard
            rootProps={{
              actionsRef,
              onOpenChange: (open, details) => {
                if (!open) {
                  details.preventUnmountOnClose();
                }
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

      it('closes the preview card when the `close` method is called', async () => {
        const onOpenChange = vi.fn();
        const actionsRef: { current: PreviewCardRoot.Actions | null } = { current: null };

        render(() => (
          <TestPreviewCard rootProps={{ defaultOpen: true, actionsRef, onOpenChange }} />
        ));
        await settle();

        expect(screen.queryByText('Content')).not.toBe(null);

        actionsRef.current?.close();
        await settle();

        expect(screen.queryByText('Content')).toBe(null);
        expect(onOpenChange).toHaveBeenLastCalledWith(
          false,
          expect.objectContaining({ reason: REASONS.imperativeAction }),
        );
        expect(screen.getByTestId('trigger')).not.toHaveAttribute('data-popup-open');
      });
    });

    describe('transition status data attributes', () => {
      it('applies data-starting-style on open with animations enabled', async () => {
        (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = false;

        render(() => <TestPreviewCard triggerProps={{ delay: 0 }} />);
        await settle();

        const trigger = screen.getByTestId('trigger');
        hoverTrigger(trigger);
        vi.advanceTimersByTime(0);
        flush();

        const popup = screen.getByTestId('popup');
        expect(popup).toHaveAttribute('data-starting-style');
        expect(popup).toHaveAttribute('data-open');

        (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
      });
    });

    describe('prop: onOpenChange', () => {
      it('does not close after hovering out of a popup opened externally', async () => {
        function App() {
          const [open, setOpen] = createSignal(false);

          return (
            <>
              <button type="button" onClick={() => setOpen(true)}>
                Show
              </button>
              <TestPreviewCard
                rootProps={{
                  get open() {
                    return open();
                  },
                  onOpenChange: setOpen,
                }}
              />
            </>
          );
        }

        await renderUpstream(() => <App />);

        fireEvent.click(screen.getByRole('button', { name: 'Show' }));

        expect(screen.queryByText('Content')).not.toBe(null);

        const positioner = screen.getByTestId('positioner');

        fireEvent.mouseEnter(positioner);
        fireEvent.mouseLeave(positioner);

        await flushMicrotasks();

        await tick(CLOSE_DELAY);

        await flushMicrotasks();

        expect(screen.queryByText('Content')).not.toBe(null);
      });

      it('closes after hovering out of a popup opened by its trigger', async () => {
        function App() {
          const [open, setOpen] = createSignal(false);

          return (
            <TestPreviewCard
              rootProps={{
                get open() {
                  return open();
                },
                onOpenChange: setOpen,
              }}
            />
          );
        }

        await renderUpstream(() => <App />);

        const trigger = screen.getByRole('link', { name: 'Link' });

        fireEvent.mouseEnter(trigger);
        fireEvent.mouseMove(trigger);

        await tick(OPEN_DELAY);
        await flushMicrotasks();

        expect(screen.queryByText('Content')).not.toBe(null);

        const positioner = screen.getByTestId('positioner');

        fireEvent.mouseEnter(positioner);
        fireEvent.mouseLeave(positioner);

        await flushMicrotasks();

        await tick(CLOSE_DELAY);
        await flushMicrotasks();

        expect(screen.queryByText('Content')).toBe(null);
      });

      it('does not call onOpenChange again when the trigger is re-hovered while open', async () => {
        const handleChange = vi.fn();

        function App() {
          const [open, setOpen] = createSignal(false);

          return (
            <TestPreviewCard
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

        await renderUpstream(() => <App />);

        expect(screen.queryByText('Content')).toBe(null);

        const trigger = screen.getByRole('link', { name: 'Link' });

        fireEvent.mouseEnter(trigger);
        fireEvent.mouseMove(trigger);

        await tick(OPEN_DELAY);

        await flushMicrotasks();

        expect(screen.getByText('Content')).not.toBe(null);
        expect(handleChange).toHaveBeenCalledTimes(1);

        // Leave and re-enter before the close delay runs out: the card stays open.
        fireEvent.mouseLeave(trigger);
        fireEvent.mouseEnter(trigger);
        fireEvent.mouseMove(trigger);

        await tick(OPEN_DELAY);
        await flushMicrotasks();

        expect(screen.getByText('Content')).not.toBe(null);
        expect(handleChange).toHaveBeenCalledTimes(1);
        expect(handleChange).toHaveBeenNthCalledWith(1, false);
      });
    });
  });

  describe('prop: children as render function', () => {
    it('passes the payload of the active trigger to a render-function child', async () => {
      render(() => (
        <PreviewCard.Root>
          {(arg: { payload?: string | undefined }) => (
            <>
              <PreviewCard.Trigger href="#" data-testid="trigger" payload="hello" delay={0}>
                Link
              </PreviewCard.Trigger>
              <PreviewCard.Portal>
                <PreviewCard.Positioner>
                  <PreviewCard.Popup data-testid="popup">{arg.payload ?? 'none'}</PreviewCard.Popup>
                </PreviewCard.Positioner>
              </PreviewCard.Portal>
            </>
          )}
        </PreviewCard.Root>
      ));
      await settle();

      hoverTrigger(screen.getByTestId('trigger'));
      await tick(0);

      expect(screen.getByTestId('popup').textContent).toBe('hello');
    });
  });

  describe('nested preview card interactions', () => {
    it('keeps the parent preview card open when clicking nested trigger', async () => {
      function Test() {
        return (
          <PreviewCard.Root defaultOpen>
            <PreviewCard.Trigger href="#">Parent</PreviewCard.Trigger>
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup data-testid="parent-popup">
                  <PreviewCard.Root>
                    <PreviewCard.Trigger href="#">Child</PreviewCard.Trigger>
                    <PreviewCard.Portal>
                      <PreviewCard.Positioner>
                        <PreviewCard.Popup data-testid="child-popup">
                          Child content
                        </PreviewCard.Popup>
                      </PreviewCard.Positioner>
                    </PreviewCard.Portal>
                  </PreviewCard.Root>
                </PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </PreviewCard.Root>
        );
      }

      await renderUpstream(() => <Test />);

      expect(screen.queryByTestId('parent-popup')).not.toBe(null);

      const childTrigger = screen.getByRole('link', { name: 'Child' });

      fireEvent.click(childTrigger);

      await flushMicrotasks();

      // Parent popup should still be open after clicking the child trigger
      expect(screen.queryByTestId('parent-popup')).not.toBe(null);
    });

    it('keeps the parent preview card open when press starts in nested popup and ends outside', async () => {
      function Test() {
        return (
          <div>
            <button type="button" data-testid="outside">
              Outside
            </button>

            <PreviewCard.Root defaultOpen>
              <PreviewCard.Trigger href="#">Parent</PreviewCard.Trigger>
              <PreviewCard.Portal>
                <PreviewCard.Positioner>
                  <PreviewCard.Popup data-testid="parent-popup">
                    <PreviewCard.Root defaultOpen>
                      <PreviewCard.Trigger href="#">Child</PreviewCard.Trigger>
                      <PreviewCard.Portal>
                        <PreviewCard.Positioner>
                          <PreviewCard.Popup data-testid="child-popup">
                            Child content
                          </PreviewCard.Popup>
                        </PreviewCard.Positioner>
                      </PreviewCard.Portal>
                    </PreviewCard.Root>
                  </PreviewCard.Popup>
                </PreviewCard.Positioner>
              </PreviewCard.Portal>
            </PreviewCard.Root>
          </div>
        );
      }

      await renderUpstream(() => <Test />);

      expect(screen.queryByTestId('parent-popup')).not.toBe(null);
      expect(screen.queryByTestId('child-popup')).not.toBe(null);

      const childPopup = screen.getByTestId('child-popup');
      const outside = screen.getByTestId('outside');

      fireEvent.pointerDown(childPopup, { pointerType: 'mouse', button: 0 });
      fireEvent.click(outside);

      await waitFor(() => {
        expect(screen.queryByTestId('parent-popup')).not.toBe(null);
      });
      expect(screen.queryByTestId('child-popup')).not.toBe(null);
    });

    it('keeps the parent preview card open when hovering nested trigger', async () => {
      function Test() {
        return (
          <PreviewCard.Root defaultOpen>
            <PreviewCard.Trigger href="#">Parent</PreviewCard.Trigger>
            <PreviewCard.Portal>
              <PreviewCard.Positioner data-testid="parent-positioner">
                <PreviewCard.Popup data-testid="parent-popup">
                  <div>Parent content</div>
                  <PreviewCard.Root>
                    <PreviewCard.Trigger href="#" data-testid="child-trigger">
                      Child
                    </PreviewCard.Trigger>
                    <PreviewCard.Portal>
                      <PreviewCard.Positioner>
                        <PreviewCard.Popup data-testid="child-popup">
                          Child content
                        </PreviewCard.Popup>
                      </PreviewCard.Positioner>
                    </PreviewCard.Portal>
                  </PreviewCard.Root>
                </PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </PreviewCard.Root>
        );
      }

      await renderUpstream(() => <Test />);

      expect(screen.queryByTestId('parent-popup')).not.toBe(null);

      const childTrigger = screen.getByTestId('child-trigger');

      // Simulate hovering from parent content to child trigger
      fireEvent.pointerDown(childTrigger, { pointerType: 'mouse' });
      fireEvent.mouseEnter(childTrigger);
      fireEvent.mouseMove(childTrigger);

      await flushMicrotasks();

      // Parent popup should still be open after hovering the child trigger
      expect(screen.queryByTestId('parent-popup')).not.toBe(null);
    });

    describe('race condition between close timers and hover-open logic', () => {
      it('keeps the parent open and re-opens the child when re-entering after partial close', async () => {
        function Test() {
          return (
            <PreviewCard.Root defaultOpen>
              <PreviewCard.Trigger href="#" data-testid="parent-trigger">
                Parent
              </PreviewCard.Trigger>
              <PreviewCard.Portal>
                <PreviewCard.Positioner>
                  <PreviewCard.Popup data-testid="parent-popup">
                    <div>Parent content</div>
                    <PreviewCard.Root>
                      <PreviewCard.Trigger href="#" data-testid="child-trigger">
                        Child
                      </PreviewCard.Trigger>
                      <PreviewCard.Portal>
                        <PreviewCard.Positioner>
                          <PreviewCard.Popup data-testid="child-popup">
                            Child content
                          </PreviewCard.Popup>
                        </PreviewCard.Positioner>
                      </PreviewCard.Portal>
                    </PreviewCard.Root>
                  </PreviewCard.Popup>
                </PreviewCard.Positioner>
              </PreviewCard.Portal>
            </PreviewCard.Root>
          );
        }

        await renderUpstream(() => <Test />);

        // Events must be triggered on positioner elements (parent of popup)
        const parentPopup = screen.getByTestId('parent-popup').parentElement!;
        const childTrigger = screen.getByTestId('child-trigger');

        fireEvent.mouseEnter(childTrigger);
        fireEvent.mouseMove(childTrigger);

        await tick(OPEN_DELAY);
        await flushMicrotasks();

        let childPopup = screen.getByTestId('child-popup').parentElement!;

        // Step 3: Move mouse outside all previews
        fireEvent.mouseLeave(childPopup);
        fireEvent.mouseLeave(parentPopup);
        fireEvent.mouseMove(document.body);

        // Advance partway through close delay but not all the way
        await tick(CLOSE_DELAY / 2);
        await flushMicrotasks();

        // Step 4: Re-enter parent popup before it closes
        fireEvent.mouseEnter(parentPopup);

        // Let the child's close delay finish — child closes
        await tick(CLOSE_DELAY);
        await flushMicrotasks();

        // Parent should still be open
        expect(screen.queryByTestId('parent-popup')).not.toBe(null);
        expect(screen.queryByTestId('child-popup')).toBe(null);

        // Step 5: Hover child trigger again to re-open child
        fireEvent.mouseEnter(childTrigger);
        fireEvent.mouseMove(childTrigger);

        await tick(OPEN_DELAY);
        await flushMicrotasks();

        // Parent and child should be open
        expect(screen.queryByTestId('parent-popup')).not.toBe(null);
        childPopup = screen.getByTestId('child-popup').parentElement!;

        fireEvent.mouseLeave(childTrigger, { relatedTarget: childPopup });
        fireEvent.mouseLeave(parentPopup, { relatedTarget: childPopup });
        fireEvent.mouseEnter(childPopup);

        await tick(CLOSE_DELAY);

        expect(screen.queryByTestId('parent-popup')).not.toBe(null);
        expect(screen.queryByTestId('child-popup')).not.toBe(null);
      });
    });

    describe('synchronized closing', () => {
      it('parent popup closes as soon as the child popup closes', async () => {
        function Test() {
          return (
            <PreviewCard.Root>
              <PreviewCard.Trigger href="#" data-testid="parent-trigger">
                Parent
              </PreviewCard.Trigger>
              <PreviewCard.Portal>
                <PreviewCard.Positioner>
                  <PreviewCard.Popup data-testid="parent-popup">
                    <div>Parent content</div>
                    <PreviewCard.Root>
                      <PreviewCard.Trigger href="#" data-testid="child-trigger">
                        Child
                      </PreviewCard.Trigger>
                      <PreviewCard.Portal>
                        <PreviewCard.Positioner>
                          <PreviewCard.Popup data-testid="child-popup">
                            Child content
                          </PreviewCard.Popup>
                        </PreviewCard.Positioner>
                      </PreviewCard.Portal>
                    </PreviewCard.Root>
                  </PreviewCard.Popup>
                </PreviewCard.Positioner>
              </PreviewCard.Portal>
            </PreviewCard.Root>
          );
        }

        await renderUpstream(() => <Test />);

        const parentTrigger = screen.getByTestId('parent-trigger');
        fireEvent.mouseEnter(parentTrigger);
        await tick(OPEN_DELAY);

        // Events must be triggered on positioner elements (parent of popup)
        const parentPopup = screen.getByTestId('parent-popup').parentElement!;
        const childTrigger = screen.getByTestId('child-trigger');

        fireEvent.mouseLeave(parentTrigger, { relatedTarget: parentPopup });
        fireEvent.mouseEnter(parentPopup);
        fireEvent.mouseEnter(childTrigger);
        await tick(OPEN_DELAY);

        const childPopup = screen.getByTestId('child-popup').parentElement!;

        fireEvent.mouseLeave(childTrigger, { relatedTarget: childPopup });
        fireEvent.mouseLeave(parentPopup, { relatedTarget: childPopup });
        fireEvent.mouseEnter(childPopup);
        fireEvent.mouseLeave(childPopup);
        fireEvent.mouseMove(document.body);

        await tick(CLOSE_DELAY + 10);
        await flushMicrotasks();

        expect(screen.queryByTestId('child-popup')).toBe(null);
        expect(screen.queryByTestId('parent-popup')).toBe(null);
      });
    });
  });

  describe('popup tree membership', () => {
    function hoverInto(trigger: HTMLElement, positioner: HTMLElement) {
      fireEvent.mouseLeave(trigger, { relatedTarget: positioner });
      fireEvent.mouseEnter(positioner);
    }

    it('closes on leave after a nested preview card closes once its portal unmounted while open', async () => {
      vi.useRealTimers();
      function App(props: { innerOpen: boolean; innerPortal: boolean }) {
        return (
          <PreviewCard.Root>
            <PreviewCard.Trigger href="#" delay={0} closeDelay={0}>
              Outer
            </PreviewCard.Trigger>
            <PreviewCard.Portal>
              <PreviewCard.Positioner data-testid="outer-positioner">
                <PreviewCard.Popup data-testid="outer">
                  <PreviewCard.Root open={props.innerOpen}>
                    <PreviewCard.Trigger href="#">Inner</PreviewCard.Trigger>
                    {props.innerPortal && (
                      <PreviewCard.Portal>
                        <PreviewCard.Positioner>
                          <PreviewCard.Popup data-testid="inner">Inner content</PreviewCard.Popup>
                        </PreviewCard.Positioner>
                      </PreviewCard.Portal>
                    )}
                  </PreviewCard.Root>
                </PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </PreviewCard.Root>
        );
      }

      const { setProps } = await renderWithProps(renderUpstream, App, {
        innerOpen: false,
        innerPortal: true,
      });

      const outerTrigger = screen.getByText('Outer');
      fireEvent.mouseEnter(outerTrigger);
      fireEvent.mouseMove(outerTrigger);
      await waitFor(() => {
        expect(screen.queryByTestId('outer')).not.toBe(null);
      });
      const outerPositioner = screen.getByTestId('outer-positioner');
      hoverInto(outerTrigger, outerPositioner);

      await setProps({ innerOpen: true, innerPortal: true });
      await waitFor(() => expect(screen.getByTestId('inner')).toBeVisible());
      // The nested card's portal unmounts while it's open, and then the card closes.
      await setProps({ innerOpen: true, innerPortal: false });
      await setProps({ innerOpen: false, innerPortal: false });
      expect(screen.getByTestId('outer')).toBeVisible();

      fireEvent.mouseLeave(outerPositioner, { relatedTarget: document.body });

      await waitFor(() => {
        expect(screen.queryByTestId('outer')).toBe(null);
      });
    });
  });
});

describe('<PreviewCard.Root /> with real timers', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('keeps the payload while a controlled reopen moves to another trigger', async () => {
    const handle = PreviewCard.createHandle<string>();
    const payloads: Array<string | undefined> = [];
    const [state, setState] = createSignal<{ open: boolean; triggerId: string | null }>({
      open: true,
      triggerId: 'first',
    });

    render(() => (
      <>
        <PreviewCard.Trigger handle={handle} id="first" href="#" payload="First">
          First
        </PreviewCard.Trigger>
        <PreviewCard.Trigger handle={handle} id="second" href="#" payload="Second">
          Second
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle} open={state().open} triggerId={state().triggerId}>
          {(arg: { payload: string | undefined }) => {
            createRenderEffect(
              () => arg.payload,
              (payload) => {
                payloads.push(payload);
              },
            );
            return (
              <PreviewCard.Portal>
                <PreviewCard.Positioner>
                  <PreviewCard.Popup>
                    <span>{arg.payload}</span>
                  </PreviewCard.Popup>
                </PreviewCard.Positioner>
              </PreviewCard.Portal>
            );
          }}
        </PreviewCard.Root>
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

  describe('data-instant', () => {
    async function setupKeepMountedCard() {
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={0}>
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal keepMounted>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-testid="popup">Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ));
      await settle();
      return screen.getByRole('link', { name: 'Link' });
    }

    it('is focus when the card opens from trigger focus', async () => {
      const trigger = await setupKeepMountedCard();
      expect(screen.getByTestId('popup')).not.toHaveAttribute('data-instant');

      trigger.focus();

      await waitFor(() => {
        expect(screen.getByTestId('popup')).toHaveAttribute('data-open');
      });
      expect(screen.getByTestId('popup')).toHaveAttribute('data-instant', 'focus');
    });

    it('is dismiss when Escape closes the card', async () => {
      const trigger = await setupKeepMountedCard();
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
  });

  describe('close requests', () => {
    it('reports the active trigger for an Escape close', async () => {
      const onOpenChange = vi.fn();
      const user = userEvent.setup();
      render(() => (
        <PreviewCard.Root defaultOpen onOpenChange={onOpenChange}>
          <PreviewCard.Trigger href="#">Trigger</PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ));
      await settle();
      expect(screen.queryByText('Content')).not.toBe(null);

      await user.keyboard('[Escape]');
      await settle();

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange.mock.calls[0][1].reason).toBe(REASONS.escapeKey);
      expect(onOpenChange.mock.calls[0][1].trigger).toBe(screen.getByText('Trigger'));
    });
  });

  describe('popup tree membership', () => {
    function hoverInto(trigger: HTMLElement, positioner: HTMLElement) {
      fireEvent.mouseLeave(trigger, { relatedTarget: positioner });
      fireEvent.mouseEnter(positioner);
    }

    it('closes a nested preview card and its parent when the pointer leaves both', async () => {
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={0} closeDelay={0}>
            Outer
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="outer-positioner">
              <PreviewCard.Popup data-testid="outer">
                <PreviewCard.Root>
                  <PreviewCard.Trigger href="#" delay={0} closeDelay={0}>
                    Inner
                  </PreviewCard.Trigger>
                  <PreviewCard.Portal>
                    <PreviewCard.Positioner data-testid="inner-positioner">
                      <PreviewCard.Popup data-testid="inner">Inner content</PreviewCard.Popup>
                    </PreviewCard.Positioner>
                  </PreviewCard.Portal>
                </PreviewCard.Root>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ));
      await settle();

      const outerTrigger = screen.getByText('Outer');
      fireEvent.mouseEnter(outerTrigger);
      fireEvent.mouseMove(outerTrigger);
      await waitFor(() => {
        expect(screen.queryByTestId('outer')).not.toBe(null);
      });
      const outerPositioner = screen.getByTestId('outer-positioner');
      hoverInto(outerTrigger, outerPositioner);

      const innerTrigger = screen.getByText('Inner');
      fireEvent.mouseEnter(innerTrigger);
      fireEvent.mouseMove(innerTrigger);
      await waitFor(() => {
        expect(screen.queryByTestId('inner')).not.toBe(null);
      });
      const innerPositioner = screen.getByTestId('inner-positioner');
      fireEvent.mouseLeave(innerTrigger, { relatedTarget: innerPositioner });
      fireEvent.mouseLeave(outerPositioner, { relatedTarget: innerPositioner });
      fireEvent.mouseEnter(innerPositioner);
      await settle();

      // Moving into the nested card keeps its parent open. The positioners hide their popups
      // until their first position resolves.
      await waitFor(() => {
        expect(screen.getByTestId('outer')).toBeVisible();
      });
      await waitFor(() => {
        expect(screen.getByTestId('inner')).toBeVisible();
      });

      fireEvent.mouseLeave(innerPositioner, { relatedTarget: document.body });

      await waitFor(() => {
        expect(screen.queryByTestId('inner')).toBe(null);
      });
      await waitFor(() => {
        expect(screen.queryByTestId('outer')).toBe(null);
      });
    });

    it('closes on leave while a kept-mounted preview card nested in it is closed', async () => {
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#" delay={0} closeDelay={0}>
            Outer
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="outer-positioner">
              <PreviewCard.Popup data-testid="outer">
                <PreviewCard.Root>
                  <PreviewCard.Trigger href="#" delay={0} closeDelay={0}>
                    Inner
                  </PreviewCard.Trigger>
                  <PreviewCard.Portal keepMounted>
                    <PreviewCard.Positioner>
                      <PreviewCard.Popup data-testid="inner">Inner content</PreviewCard.Popup>
                    </PreviewCard.Positioner>
                  </PreviewCard.Portal>
                </PreviewCard.Root>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ));
      await settle();

      const outerTrigger = screen.getByText('Outer');
      fireEvent.mouseEnter(outerTrigger);
      fireEvent.mouseMove(outerTrigger);
      await waitFor(() => {
        expect(screen.queryByTestId('outer')).not.toBe(null);
      });
      const outerPositioner = screen.getByTestId('outer-positioner');
      hoverInto(outerTrigger, outerPositioner);
      // The nested card stays mounted while closed.
      expect(screen.getByTestId('inner')).not.toBeVisible();

      fireEvent.mouseLeave(outerPositioner, { relatedTarget: document.body });

      await waitFor(() => {
        expect(screen.queryByTestId('outer')).toBe(null);
      });
    });
  });
});

popupConformanceTests({
  createComponent: (props) => (
    <PreviewCard.Root {...props.root}>
      <PreviewCard.Trigger href="#" {...props.trigger}>
        Link
      </PreviewCard.Trigger>
      <PreviewCard.Portal {...props.portal}>
        <PreviewCard.Positioner>
          <PreviewCard.Popup {...props.popup}>Content</PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  ),
  render: createRenderer().render,
  triggerMouseAction: 'hover',
});
