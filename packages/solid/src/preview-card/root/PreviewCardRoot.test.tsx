/* eslint-disable react/jsx-fragments */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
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

describe.skipIf(!isJSDOM)('<PreviewCard.Root />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe.each([
    ['contained triggers', ContainedTriggerPreviewCard],
    ['detached triggers', DetachedTriggerPreviewCard],
    ['multiple detached triggers', MultipleDetachedTriggersPreviewCard],
  ] as Array<[string, (props: TestPreviewCardProps) => JSX.Element]>)(
    'when using %s',
    (_name, TestPreviewCard) => {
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
    },
  );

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
});
