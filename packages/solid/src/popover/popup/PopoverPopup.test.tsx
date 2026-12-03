import type { JSX } from '@solidjs/web';
import { createSignal, flush } from 'solid-js';
import { Toolbar } from '@base-ui/solid/toolbar';
import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';
import {
  act,
  flushMicrotasks,
  isJSDOM,
  captureRenderError,
  popupFocusPropsTests,
  createRenderer,
  describeConformance,
} from '#test-utils';

import { beforeEach, describe, expect, it } from 'vitest';

import { Popover } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Popover.Popup />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a dialog role with the floating id', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger data-testid="trigger">Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const popup = screen.getByTestId('popup');
    expect(popup).toHaveAttribute('role', 'dialog');
    expect(popup.getAttribute('id')).not.toBeNull();
    expect(popup).toHaveAttribute('tabindex', '-1');
  });

  describe('prop: id', () => {
    it('uses a custom id for the popup and the trigger', async () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup" id="custom-popup" />
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const trigger = screen.getByTestId('trigger');
      fireEvent.click(trigger);
      await settle();

      const popup = screen.getByTestId('popup');
      expect(popup).toHaveAttribute('id', 'custom-popup');
      expect(trigger).toHaveAttribute('aria-controls', 'custom-popup');
    });

    it('keeps the generated id when undefined', async () => {
      render(() => (
        <Popover.Root>
          <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup" id={undefined} />
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const trigger = screen.getByTestId('trigger');
      fireEvent.click(trigger);
      await settle();

      const popup = screen.getByTestId('popup');
      expect(popup.id).not.toBe('');
      expect(trigger).toHaveAttribute('aria-controls', popup.id);
    });
  });

  it('is labelled by the title and described by the description', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">
              <Popover.Title data-testid="title">The title</Popover.Title>
              <Popover.Description data-testid="description">The description</Popover.Description>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const popup = screen.getByTestId('popup');
    const title = screen.getByTestId('title');
    const description = screen.getByTestId('description');

    expect(title.tagName).toBe('H2');
    expect(description.tagName).toBe('P');
    expect(popup).toHaveAttribute('aria-labelledby', title.getAttribute('id')!);
    expect(popup).toHaveAttribute('aria-describedby', description.getAttribute('id')!);
  });

  it('removes the labelling ids when title and description unmount', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal keepMounted>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const popup = screen.getByTestId('popup');
    expect(popup).not.toHaveAttribute('aria-labelledby');
    expect(popup).not.toHaveAttribute('aria-describedby');
  });

  it('applies transition status data attributes while open and closed', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger data-testid="trigger">Trigger</Popover.Trigger>
        <Popover.Portal keepMounted>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const popup = screen.getByTestId('popup');
    expect(popup).toHaveAttribute('data-open');
    expect(popup).not.toHaveAttribute('data-closed');

    fireEvent.keyDown(document.body, { key: 'Escape' });
    await settle();

    expect(popup).toHaveAttribute('data-closed');
    expect(popup).not.toHaveAttribute('data-open');
  });

  it('applies data-starting-style while opening with animations enabled', async () => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = false;

    render(() => (
      <Popover.Root>
        <Popover.Trigger data-testid="trigger">Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    fireEvent.click(screen.getByTestId('trigger'));
    flush();

    const popup = screen.getByTestId('popup');
    expect(popup).toHaveAttribute('data-starting-style');
    expect(popup).toHaveAttribute('data-open');

    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describeConformance(
    (props) => <Popover.Popup {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Popover.Root open>
            <Popover.Trigger>Trigger</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>{node()}</Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        ));
      },
    }),
  );

  it('throws a descriptive error when rendered outside <Popover.Root>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(await captureRenderError(() => <Popover.Popup />)).toThrow(
        'Base UI: PopoverRootContext is missing. Popover parts must be placed within <Popover.Root>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('throws a descriptive error when rendered outside <Popover.Positioner>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(
        await captureRenderError(() => (
          <Popover.Root open>
            <Popover.Popup />
          </Popover.Root>
        )),
      ).toThrow(
        'Base UI: PopoverPositionerContext is missing. PopoverPositioner parts must be placed within <Popover.Positioner>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('should render the children', async () => {
    await renderUpstream(() => (
      <Popover.Root open>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));

    expect(screen.getByText('Content')).not.toBe(null);
  });

  const { clock } = createRenderer();

  it.skipIf(isJSDOM)('focuses the popup when the active element becomes display:none', async () => {
    function TestComponent() {
      const [hidden, setHidden] = createSignal(false);

      return (
        <Popover.Root open>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">
                <button
                  data-testid="hide-button"
                  style={{ display: hidden() ? 'none' : undefined }}
                  onClick={() => setHidden(true)}
                >
                  Hide
                </button>
                <input />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      );
    }

    const { user } = await renderUpstream(() => <TestComponent />);

    await waitFor(() => {
      expect(screen.getByTestId('hide-button')).toHaveFocus();
    });

    await user.click(screen.getByTestId('hide-button'));

    await waitFor(() => {
      expect(screen.getByTestId('popup')).toHaveFocus();
    });
  });

  describe('openOnHover: delay + click', () => {
    clock.withFakeTimers();

    it('returns focus to the trigger if opened by click before the hover delay completes', async () => {
      await renderUpstream(() => (
        <Popover.Root>
          <Popover.Trigger openOnHover delay={300}>
            Open
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      const trigger = screen.getByText('Open');

      fireEvent.mouseEnter(trigger);
      fireEvent.mouseMove(trigger);

      clock.tick(100);

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.getByText('Close')).not.toBe(null);

      clock.tick(1000);
      await flushMicrotasks();

      fireEvent.click(screen.getByText('Close'));
      await flushMicrotasks();

      expect(trigger).toHaveFocus();
    });
  });

  describe('inside a toolbar', () => {
    function ToolbarPopover(props: { children: JSX.Element }) {
      return (
        <Toolbar.Root>
          <Toolbar.Button>First</Toolbar.Button>
          <Popover.Root>
            <Toolbar.Button
              render={(props) => <Popover.Trigger {...(props as Popover.Trigger.Props)} />}
            >
              Open
            </Toolbar.Button>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{props.children}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
          <Toolbar.Button>Last</Toolbar.Button>
        </Toolbar.Root>
      );
    }

    // The popup is portaled but still bubbles React events up to `Toolbar.Root`, whose composite
    // handler would move the roving highlight and pull focus out of the open popup.
    it('does not relay composite keys from the popup to the toolbar', async () => {
      const { user } = await renderUpstream(() => (
        <ToolbarPopover>
          <button type="button">Inside</button>
        </ToolbarPopover>
      ));

      // The toolbar itself still navigates with the same key, so a passing assertion below can't
      // come from an inert toolbar.
      await user.keyboard('[Tab]');
      expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
      await user.keyboard('[ArrowRight]');
      const trigger = screen.getByRole('button', { name: 'Open' });
      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });

      await user.keyboard('[Enter]');
      const insideButton = screen.getByRole('button', { name: 'Inside' });
      await waitFor(() => {
        expect(insideButton).toHaveFocus();
      });

      await user.keyboard('[ArrowRight]');
      await flushMicrotasks();

      expect(insideButton).toHaveFocus();
      expect(screen.getByRole('button', { name: 'Last' })).not.toHaveFocus();
    });

    // Shielding the toolbar must not disable the keys inside the popup: only propagation is
    // stopped, so native caret movement in popup content keeps working.
    it('keeps composite keys working inside the popup content', async () => {
      const { user } = await renderUpstream(() => (
        <ToolbarPopover>
          <input defaultValue="ab" />
        </ToolbarPopover>
      ));

      await user.click(screen.getByRole('button', { name: 'Open' }));

      const input = screen.getByRole('textbox') as HTMLInputElement;
      await waitFor(() => {
        expect(input).toHaveFocus();
      });

      await act(async () => {
        input.setSelectionRange(0, 0);
      });
      await user.keyboard('[ArrowRight]');

      expect(input.selectionStart).toBe(1);
      expect(screen.getByRole('button', { name: 'Last' })).not.toHaveFocus();
    });
  });
});

describe('focus conformance', () => {
  popupFocusPropsTests({
    render: createRenderer().render,
    createComponent: ({ children, ...focusProps }) => (
      <Popover.Root>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup {...focusProps}>
              {children}
              <Popover.Close>Close</Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ),
  });
});
