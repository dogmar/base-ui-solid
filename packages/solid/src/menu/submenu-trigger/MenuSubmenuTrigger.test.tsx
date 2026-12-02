import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

async function tick(ms: number) {
  vi.advanceTimersByTime(ms);
  await flushMicrotasks();
}

function NestedMenu(props: {
  submenuTriggerProps?: Menu.SubmenuTrigger.Props | undefined;
  submenuRootProps?: Partial<Menu.SubmenuRoot.Props> | undefined;
}): JSX.Element {
  return (
    <Menu.Root>
      <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner data-testid="root-positioner">
          <Menu.Popup data-testid="root-popup">
            <Menu.Item data-testid="item-1">1</Menu.Item>
            <Menu.SubmenuRoot {...(props.submenuRootProps ?? {})}>
              <Menu.SubmenuTrigger
                data-testid="submenu-trigger"
                {...(props.submenuTriggerProps ?? {})}
              >
                More
              </Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner data-testid="submenu-positioner">
                  <Menu.Popup data-testid="submenu-popup">
                    <Menu.Item data-testid="subitem-1">2.1</Menu.Item>
                    <Menu.Item data-testid="subitem-2">2.2</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
            <Menu.Item data-testid="item-3">3</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

describe('<Menu.SubmenuTrigger />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders a menuitem with aria-haspopup inside the parent menu', async () => {
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    fireEvent.click(trigger);
    await flushMicrotasks();

    const submenuTrigger = screen.getByTestId('submenu-trigger');
    expect(submenuTrigger).toHaveAttribute('role', 'menuitem');
    expect(submenuTrigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(submenuTrigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens the submenu with the right arrow key and focuses its first item', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    const submenuTrigger = screen.getByTestId('submenu-trigger');
    await waitFor(() => {
      expect(submenuTrigger).toHaveFocus();
    });

    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();

    expect(screen.queryByTestId('submenu-popup')).not.toBeNull();
    expect(submenuTrigger).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => {
      expect(screen.getByTestId('subitem-1')).toHaveFocus();
    });
  });

  it('closes the submenu with the left arrow key and returns focus to its trigger', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    const submenuTrigger = screen.getByTestId('submenu-trigger');
    await waitFor(() => {
      expect(submenuTrigger).toHaveFocus();
    });

    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('subitem-1')).toHaveFocus();
    });

    await user.keyboard('{ArrowLeft}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu-popup')).toBeNull();
    });
    // The parent menu stays open.
    expect(screen.queryByTestId('root-popup')).not.toBeNull();
    await waitFor(() => {
      expect(submenuTrigger).toHaveFocus();
    });
  });

  it('keeps the submenu closed when pressing the main-axis arrow key on its trigger', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    expect(screen.queryByTestId('submenu-popup')).toBeNull();
    await waitFor(() => {
      expect(screen.getByTestId('item-3')).toHaveFocus();
    });
  });

  it('opens the submenu on hover after the delay once the pointer has moved', async () => {
    vi.useFakeTimers();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    fireEvent.click(trigger);
    await flushMicrotasks();

    const popup = screen.getByTestId('root-popup');
    const submenuTrigger = screen.getByTestId('submenu-trigger');

    // Enable mouse-driven hover opens (the root listens for mousemove).
    fireEvent.mouseMove(popup);
    await flushMicrotasks();

    fireEvent.pointerEnter(submenuTrigger, { pointerType: 'mouse' });
    fireEvent.mouseEnter(submenuTrigger);
    fireEvent.mouseMove(submenuTrigger);
    await flushMicrotasks();

    expect(screen.queryByTestId('submenu-popup')).toBeNull();

    await tick(100);

    expect(screen.queryByTestId('submenu-popup')).not.toBeNull();
  });

  it('does not open the submenu on hover when openOnHover is false', async () => {
    vi.useFakeTimers();
    render(() => <NestedMenu submenuTriggerProps={{ openOnHover: false }} />);
    const trigger = screen.getByTestId('trigger');

    fireEvent.click(trigger);
    await flushMicrotasks();

    const popup = screen.getByTestId('root-popup');
    const submenuTrigger = screen.getByTestId('submenu-trigger');

    fireEvent.mouseMove(popup);
    await flushMicrotasks();

    fireEvent.pointerEnter(submenuTrigger, { pointerType: 'mouse' });
    fireEvent.mouseEnter(submenuTrigger);
    fireEvent.mouseMove(submenuTrigger);
    await tick(200);

    expect(screen.queryByTestId('submenu-popup')).toBeNull();
  });

  it('opens the submenu on click when openOnHover is false', async () => {
    render(() => <NestedMenu submenuTriggerProps={{ openOnHover: false }} />);
    const trigger = screen.getByTestId('trigger');

    fireEvent.click(trigger);
    await flushMicrotasks();

    const submenuTrigger = screen.getByTestId('submenu-trigger');
    fireEvent.click(submenuTrigger);
    await flushMicrotasks();

    expect(screen.queryByTestId('submenu-popup')).not.toBeNull();
  });

  it('closes the whole tree when Escape is pressed in a submenu by default', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });
    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('subitem-1')).toHaveFocus();
    });

    await user.keyboard('{Escape}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu-popup')).toBeNull();
    });
    // By default, Escape closes only the submenu, not the parent menu.
    expect(screen.queryByTestId('root-popup')).not.toBeNull();
  });

  it('closes the parent menu as well when closeParentOnEsc is true', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu submenuRootProps={{ closeParentOnEsc: true }} />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });
    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('subitem-1')).toHaveFocus();
    });

    await user.keyboard('{Escape}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu-popup')).toBeNull();
    });
    await waitFor(() => {
      expect(screen.queryByTestId('root-popup')).toBeNull();
    });
  });

  it('closes the submenu when hovering a different item in the parent menu', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });
    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();

    expect(screen.queryByTestId('submenu-popup')).not.toBeNull();

    const item1 = screen.getByTestId('item-1');
    fireEvent.mouseMove(item1);
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu-popup')).toBeNull();
    });
    expect(screen.queryByTestId('root-popup')).not.toBeNull();
  });

  it('item navigation works inside the submenu', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });
    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('subitem-1')).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('subitem-2')).toHaveFocus();
    });
  });
});
