import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Menu } from '..';
import { REASONS } from '../../internals/reasons';
import { createRef } from '../../solid-utils/refs';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Menu.Positioner />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a presentation element with side and align data attributes', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner data-testid="positioner" side="bottom" align="start">
            <Menu.Popup>
              <Menu.Item>1</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('role', 'presentation');
    expect(positioner).toHaveAttribute('data-open');
    expect(positioner).toHaveAttribute('data-side', 'bottom');
    expect(positioner).toHaveAttribute('data-align', 'start');
  });

  it('uses inline-end side for submenus by default', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot defaultOpen>
                <Menu.SubmenuTrigger data-testid="submenu-trigger">More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner data-testid="submenu-positioner">
                    <Menu.Popup>
                      <Menu.Item>2.1</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const submenuPositioner = screen.getByTestId('submenu-positioner');
    expect(submenuPositioner).toHaveAttribute('data-side', 'inline-end');
    expect(submenuPositioner).toHaveAttribute('data-align', 'start');
  });

  it('closes an open submenu with a sibling reason when its controlled parent closes', async () => {
    const onSubmenuOpenChange = vi.fn();
    const [open, setOpen] = createSignal(true);

    render(() => (
      <Menu.Root open={open()}>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal keepMounted>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot defaultOpen onOpenChange={onSubmenuOpenChange}>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="submenu-popup" />
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();
    expect(screen.queryByTestId('submenu-popup')).not.toBe(null);

    setOpen(false);
    await flushMicrotasks();

    await waitFor(() => {
      expect(onSubmenuOpenChange.mock.lastCall?.[0]).toBe(false);
    });
    expect(onSubmenuOpenChange.mock.lastCall?.[1].reason).toBe('sibling-open');
  });

  it('closes an open submenu with imperativeAction when the parent closes through actionsRef', async () => {
    const actionsRef = createRef<Menu.Root.Actions>();
    const onSubmenuOpenChange = vi.fn();
    const user = userEvent.setup();
    render(() => (
      <Menu.Root actionsRef={actionsRef}>
        <Menu.Trigger>Menu</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot onOpenChange={onSubmenuOpenChange}>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="submenu-popup">
                      <Menu.Item>Item</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await flushMicrotasks();
    await user.click(await screen.findByRole('menuitem', { name: 'More' }));
    await flushMicrotasks();
    await screen.findByTestId('submenu-popup');
    onSubmenuOpenChange.mockClear();

    actionsRef.current!.close();
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu-popup')).toBe(null);
    });
    expect(onSubmenuOpenChange).toHaveBeenCalledTimes(1);
    expect(onSubmenuOpenChange.mock.calls[0][0]).toBe(false);
    expect(onSubmenuOpenChange.mock.calls[0][1].reason).toBe(REASONS.imperativeAction);
  });
});
