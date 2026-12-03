import { Toolbar } from '@base-ui/solid/toolbar';
import {
  createRenderer,
  isJSDOM,
  resetBrowserPointer,
  captureRenderError,
  describeConformance,
} from '#test-utils';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createSignal, flush } from 'solid-js';

import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';

import userEvent from '@testing-library/user-event';

import { Tooltip } from '..';

import type { TooltipRoot } from '../root/TooltipRoot';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Tooltip.Trigger />', () => {
  it('throws a descriptive error when rendered without a root or a handle', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(await captureRenderError(() => <Tooltip.Trigger>Trigger</Tooltip.Trigger>)).toThrow(
        'Base UI: <Tooltip.Trigger> must be either used within a <Tooltip.Root> component or provided with a handle.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('removes `data-popup-open` as soon as `open` becomes false', async () => {
    function TooltipWithPreventedUnmount() {
      const [open, setOpen] = createSignal(false, { ownedWrite: true });

      return (
        <Tooltip.Root
          open={open()}
          onOpenChange={(nextOpen: boolean, eventDetails: TooltipRoot.ChangeEventDetails) => {
            if (!nextOpen) {
              eventDetails.preventUnmountOnClose();
            }
            setOpen(nextOpen);
          }}
        >
          <Tooltip.Trigger
            data-testid="trigger"
            delay={0}
            closeDelay={0}
            style={{ 'pointer-events': 'none' }}
          >
            Trigger
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      );
    }

    render(() => <TooltipWithPreventedUnmount />);
    await settle();
    const trigger = screen.getByTestId('trigger');

    fireEvent.mouseEnter(trigger);
    fireEvent.mouseMove(trigger);
    await settle();
    expect(trigger).toHaveAttribute('data-popup-open');
    expect(screen.getByText('Content')).not.toBe(null);

    fireEvent.mouseLeave(trigger);
    await settle();
    expect(trigger).not.toHaveAttribute('data-popup-open');
    expect(screen.getByText('Content')).not.toBe(null);
  });

  it('opens when the rendered trigger element has its own id', async () => {
    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger
          delay={0}
          closeDelay={0}
          render={(props) => <button {...props} id="custom-button" data-testid="trigger" />}
        >
          Trigger
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');

    expect(trigger).toHaveAttribute('id', 'custom-button');

    fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
    fireEvent.mouseEnter(trigger);
    fireEvent.mouseMove(trigger);

    await waitFor(() => {
      expect(screen.queryByTestId('popup')).not.toBe(null);
    });
    // The active-trigger id is reassociated to the internal registration id by
    // `useImplicitActiveTrigger` on a later flush. Re-query the trigger: the
    // reassociation can re-create the rendered element.
    await waitFor(() => {
      expect(screen.getByTestId('trigger')).toHaveAttribute('data-popup-open');
    });
  });

  describe('once the tooltip has unmounted', () => {
    beforeEach(() => {
      (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
    });

    it('stays closed when focus returns to the trigger after leaving the window', async () => {
      const user = userEvent.setup();
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger>Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ));
      await settle();
      const trigger = screen.getByRole('button', { name: 'Trigger' });

      await user.keyboard('[Tab]');
      expect(trigger).toHaveFocus();
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null);
      });

      await user.keyboard('[Escape]');
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null);
      });

      // Leaving the window blurs the trigger, then the window, while the trigger stays the
      // active element; coming back focuses the window, then the trigger.
      // The focus hook listens with `focusin`/`focusout` semantics (PORTING.md rule 10a).
      fireEvent.blur(trigger);
      fireEvent.focusOut(trigger);
      fireEvent.blur(window);
      fireEvent.focus(window);
      fireEvent.focus(trigger);
      fireEvent.focusIn(trigger);
      await new Promise((resolve) => {
        setTimeout(resolve, 50);
      });
      await settle();

      expect(screen.queryByTestId('popup')).toBe(null);
    });

    it('does not request an open when its previously active trigger is hovered while the tooltip is open without a trigger', async () => {
      const onOpenChange = vi.fn();
      const [open, setOpen] = createSignal(false);
      const user = userEvent.setup();

      render(() => (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open externally
          </button>
          <Tooltip.Root
            open={open()}
            onOpenChange={(nextOpen, eventDetails) => {
              onOpenChange(nextOpen, eventDetails);
              setOpen(nextOpen);
            }}
          >
            <Tooltip.Trigger delay={50}>Trigger</Tooltip.Trigger>
            <Tooltip.Trigger delay={50}>Other trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </>
      ));
      await settle();
      const trigger = screen.getByRole('button', { name: 'Trigger' });

      trigger.focus();
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null);
      });
      trigger.blur();
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null);
      });

      await user.click(screen.getByRole('button', { name: 'Open externally' }));
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).not.toBe(null);
      });
      onOpenChange.mockClear();

      await user.hover(trigger);
      await new Promise((resolve) => {
        setTimeout(resolve, 100);
      });
      await settle();

      expect(onOpenChange).not.toHaveBeenCalled();
    });
  });

  describeConformance(
    (props) => <Tooltip.Trigger {...props} />,
    () => ({
      refInstanceof: window.HTMLButtonElement,
      render(node) {
        return render(() => <Tooltip.Root>{node()}</Tooltip.Root>);
      },
    }),
  );

  // Tests here hover triggers with the real pointer and leave it resting on one, which the next
  // render would put a fresh trigger under, opening the tooltip before the test interacts.
  beforeEach(resetBrowserPointer);

  const { render: renderUpstream } = createRenderer();

  it.skipIf(isJSDOM)(
    'opens on delayed hover when rendered as a disabled toolbar button',
    async () => {
      const { user } = await renderUpstream(() => (
        <Toolbar.Root>
          <Tooltip.Root>
            <Tooltip.Trigger
              delay={20}
              render={(props) => (
                <Toolbar.Button
                  {...(props as Toolbar.Button.Props)}
                  disabled
                  data-testid="trigger"
                />
              )}
            >
              Push
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup data-testid="popup">Nothing to push</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Toolbar.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      expect(trigger).not.toHaveAttribute('disabled');
      expect(trigger).toHaveAttribute('aria-disabled', 'true');

      await user.hover(trigger);

      await waitFor(() => {
        expect(screen.getByTestId('popup')).not.toBe(null);
      });
    },
  );
});
