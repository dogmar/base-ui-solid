import { createSignal, flush } from 'solid-js';
import { vi, beforeEach, describe, expect, it } from 'vitest';
import { Dialog } from '@base-ui/solid/dialog';
import {
  wait,
  captureRenderError,
  popupFocusPropsTests,
  createRenderer,
  act,
  describeConformance,
} from '#test-utils';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { ToolbarRootContext } from '../../toolbar/root/ToolbarRootContext';
import { createRef } from '../../solid-utils/refs';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Menu.Popup />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders role="menu" with the focusable popup props', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item>1</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const popup = screen.getByTestId('popup');
    expect(popup).toHaveAttribute('role', 'menu');
    expect(popup).toHaveAttribute('tabindex', '-1');
    expect(popup).toHaveAttribute('data-rootownerid');
  });

  it('stays mounted while closed when the portal keeps it mounted', async () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal keepMounted>
          <Menu.Positioner data-testid="positioner">
            <Menu.Popup data-testid="popup">
              <Menu.Item>1</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('hidden');
    expect(screen.getByTestId('popup')).toHaveAttribute('data-closed');

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    expect(positioner).not.toHaveAttribute('hidden');
    await waitFor(() => {
      expect(screen.getByTestId('popup')).toHaveAttribute('data-open');
    });
  });

  it('unmounts when closed without keepMounted', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item>1</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();
    expect(screen.getByTestId('popup')).not.toBeNull();

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('popup')).toBeNull();
    });
  });

  describeConformance(
    (props) => <Menu.Popup {...props} />,
    () => ({
      render: (node) => {
        return render(() => (
          <Menu.Root open>
            <Menu.Portal>
              <Menu.Positioner>{node()}</Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));
      },
      refInstanceof: window.HTMLDivElement,
    }),
  );

  it('throws when rendered outside Menu.Positioner', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(
        await captureRenderError(() => (
          <Menu.Root open>
            <Menu.Popup />
          </Menu.Root>
        )),
      ).toThrow(
        'Base UI: MenuPositionerContext is missing. MenuPositioner parts must be placed within <Menu.Positioner>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('uses an aria-label instead of the trigger label', async () => {
    await renderUpstream(() => (
      <Menu.Root open>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup aria-label="Commands" />
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));

    const popup = screen.getByRole('menu', { name: 'Commands' });
    expect(popup).not.toHaveAttribute('aria-labelledby');
  });

  it('uses aria-labelledby from a render element', async () => {
    await renderUpstream(() => (
      <Menu.Root open>
        <span id="commands-label">Commands</span>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup render="section" aria-labelledby="commands-label" />
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));

    expect(screen.getByRole('menu', { name: 'Commands' })).toHaveAttribute(
      'aria-labelledby',
      'commands-label',
    );
  });

  it('enters the items at the list boundary when an arrow key leaves custom popup content', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <button type="button">Custom</button>
              <Menu.Item>One</Menu.Item>
              <Menu.Item>Two</Menu.Item>
              <Menu.Item>Three</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const one = await screen.findByRole('menuitem', { name: 'One' });
    await act(async () => one.focus());
    await user.keyboard('[ArrowDown]');
    // Mid-list, so continuing from the highlight would reach Three instead.
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus());

    await act(async () => screen.getByRole('button', { name: 'Custom' }).focus());
    await user.keyboard('[ArrowDown]');

    await waitFor(() => expect(one).toHaveFocus());
  });

  it('moves focus into the items when the boundary item is already highlighted', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <a href="#profile">Profile</a>
              <Menu.Item>One</Menu.Item>
              <Menu.Item>Two</Menu.Item>
              <Menu.Item>Three</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));

    await act(async () => screen.getByRole('button', { name: 'Open' }).focus());
    await user.keyboard('[Enter]');

    const one = await screen.findByRole('menuitem', { name: 'One' });
    await waitFor(() => expect(one).toHaveAttribute('data-highlighted'));
    await act(async () => screen.getByRole('link', { name: 'Profile' }).focus());
    expect(one).toHaveAttribute('data-highlighted');

    await user.keyboard('[ArrowDown]');
    await waitFor(() => expect(one).toHaveFocus());

    await user.keyboard('[ArrowDown]');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus());
  });

  it('moves focus into the items when the last item is already highlighted', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <a href="#profile">Profile</a>
              <Menu.Item>One</Menu.Item>
              <Menu.Item>Two</Menu.Item>
              <Menu.Item>Three</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));

    await act(async () => screen.getByRole('button', { name: 'Open' }).focus());
    await user.keyboard('[ArrowUp]');

    const three = await screen.findByRole('menuitem', { name: 'Three' });
    await waitFor(() => expect(three).toHaveAttribute('data-highlighted'));
    await act(async () => screen.getByRole('link', { name: 'Profile' }).focus());
    expect(three).toHaveAttribute('data-highlighted');

    await user.keyboard('[ArrowUp]');
    await waitFor(() => expect(three).toHaveFocus());

    await user.keyboard('[ArrowUp]');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus());
  });

  describe('prop: finalFocus', () => {
    it('receives the interaction type of the item press that closed the menu', async () => {
      const finalFocus = vi.fn(() => true);

      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup finalFocus={finalFocus}>
                <Menu.Item>Close</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByText('Open');

      await user.click(trigger);
      const item = await screen.findByText('Close');
      fireEvent.pointerDown(item, { pointerType: 'mouse' });
      fireEvent.click(item, { detail: 1 });
      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
      expect(finalFocus).toHaveBeenLastCalledWith('mouse');

      await user.keyboard('{Enter}');
      await screen.findByText('Close');
      await user.keyboard('{Enter}');
      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
      expect(finalFocus).toHaveBeenLastCalledWith('keyboard');
    });

    it('receives the mouse interaction type after a drag-release item selection', async () => {
      const finalFocus = vi.fn(() => true);

      await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup finalFocus={finalFocus}>
                <Menu.Item>Close</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByText('Open');
      fireEvent.mouseDown(trigger);
      const item = await screen.findByText('Close');

      // Drag-release selection is only armed 200ms after the trigger press.
      await act(() => wait(200));
      fireEvent.mouseUp(item);

      await waitFor(() => {
        expect(screen.queryByText('Close')).toBe(null);
      });
      expect(finalFocus).toHaveBeenLastCalledWith('mouse');
    });
  });

  it('stops toolbar navigation keys without blocking ordinary key events', async () => {
    const onParentKeyDown = vi.fn();

    await renderUpstream(() => (
      <ToolbarRootContext value={{ disabled: () => false, orientation: () => 'horizontal' }}>
        <div onKeyDown={onParentKeyDown}>
          <Menu.Root>
            <Menu.Portal keepMounted>
              <Menu.Positioner>
                <Menu.Popup data-testid="popup" />
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      </ToolbarRootContext>
    ));

    const popup = screen.getByTestId('popup');
    fireEvent(
      popup,
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowRight' }),
    );
    expect(onParentKeyDown).not.toHaveBeenCalled();

    fireEvent(popup, new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'F1' }));
    expect(onParentKeyDown).toHaveBeenCalled();
    expect(onParentKeyDown.mock.calls.every(([event]) => event.key === 'F1')).toBe(true);
  });

  it.each([
    { name: 'its trigger', live: false },
    // Live regions outside a modal stay exposed to assistive tech.
    { name: 'its trigger in a live region', live: true },
  ])(
    'does not move focus behind a modal dialog to $name when an item hides the menu trigger',
    async ({ live }) => {
      function App() {
        const [step, setStep] = createSignal(1);
        const dialogTrigger = () => <Dialog.Trigger>Create</Dialog.Trigger>;
        return (
          <Dialog.Root>
            {live ? <div aria-live="polite">{dialogTrigger()}</div> : dialogTrigger()}
            <Dialog.Portal>
              <Dialog.Popup>
                <div hidden={step() !== 1}>
                  <Menu.Root>
                    <Menu.Trigger>Template</Menu.Trigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup>
                          <Menu.Item onClick={() => setStep(2)}>Blank</Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.Root>
                </div>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        );
      }

      const { user } = await renderUpstream(() => <App />);
      const dialogTrigger = screen.getByRole('button', { name: 'Create' });
      await user.click(dialogTrigger);
      await user.click(await screen.findByRole('button', { name: 'Template' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Blank' }));

      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Blank' })).toBe(null);
      });
      await flushMicrotasks();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(dialogTrigger).not.toHaveFocus();
    },
  );

  it('keeps focus on an input that autofocuses when the trigger is hidden as the menu closes', async () => {
    function App() {
      const [renaming, setRenaming] = createSignal(false);
      const renameRequested = createRef(false);
      return (
        <div>
          <Menu.Root>
            <Menu.Trigger>Other</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>Item</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          {renaming() && (
            <input aria-label="Name" ref={(input) => queueMicrotask(() => input.focus())} />
          )}
          <Menu.Root
            onOpenChangeComplete={(open) => {
              if (!open && renameRequested.current) {
                renameRequested.current = false;
                setRenaming(true);
              }
            }}
          >
            <Menu.Trigger hidden={renaming()}>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item
                    onClick={() => {
                      renameRequested.current = true;
                    }}
                  >
                    Rename
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      );
    }

    const { user } = await renderUpstream(() => <App />);
    // Leaves the other trigger in the return-focus history.
    await user.click(screen.getByRole('button', { name: 'Other' }));
    await screen.findByRole('menuitem', { name: 'Item' });
    await user.keyboard('[Escape]');
    await waitFor(() => {
      expect(screen.queryByRole('menuitem', { name: 'Item' })).toBe(null);
    });

    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Rename' }));

    const input = await screen.findByRole('textbox', { name: 'Name' });
    await waitFor(() => {
      expect(screen.queryByRole('menuitem', { name: 'Rename' })).toBe(null);
    });
    await flushMicrotasks();
    expect(input).toHaveFocus();
  });
});

describe('focus conformance', () => {
  popupFocusPropsTests({
    render: createRenderer().render,
    initialFocus: false,
    createComponent: ({ children, finalFocus }) => (
      <Menu.Root>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup finalFocus={finalFocus}>
              {children}
              <Menu.Item>Close</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ),
  });
});
