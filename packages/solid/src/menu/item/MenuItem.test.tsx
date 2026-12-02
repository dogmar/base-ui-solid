import { beforeEach, describe, expect, it, vi } from 'vitest';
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

function ItemMenu(props: { itemProps?: Menu.Item.Props | undefined }): JSX.Element {
  return (
    <Menu.Root defaultOpen>
      <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.Item data-testid="item" {...(props.itemProps ?? {})}>
              Item
            </Menu.Item>
            <Menu.Item data-testid="other">Other</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

describe('<Menu.Item />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders role="menuitem"', async () => {
    render(() => <ItemMenu />);
    await flushMicrotasks();

    expect(screen.getByTestId('item')).toHaveAttribute('role', 'menuitem');
  });

  it('calls onClick and closes the menu when activated', async () => {
    const onClick = vi.fn();
    render(() => <ItemMenu itemProps={{ onClick }} />);
    await flushMicrotasks();

    fireEvent.click(screen.getByTestId('item'));
    await flushMicrotasks();

    expect(onClick).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
  });

  it('applies data-disabled and skips activation when disabled', async () => {
    const onClick = vi.fn();
    render(() => <ItemMenu itemProps={{ disabled: true, onClick }} />);
    await flushMicrotasks();

    const item = screen.getByTestId('item');
    expect(item).toHaveAttribute('data-disabled');
    expect(item).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(item);
    await flushMicrotasks();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('applies data-highlighted to the active item', async () => {
    const user = userEvent.setup();
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item data-testid="item">Item</Menu.Item>
              <Menu.Item data-testid="other">Other</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    const item = screen.getByTestId('item');
    await waitFor(() => {
      expect(item).toHaveAttribute('data-highlighted');
    });
    expect(screen.getByTestId('other')).not.toHaveAttribute('data-highlighted');

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.getByTestId('other')).toHaveAttribute('data-highlighted');
    });
    expect(item).not.toHaveAttribute('data-highlighted');
  });

  it('activates with the Space key', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item data-testid="item" onClick={onClick}>
                Item
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item')).toHaveFocus();
    });

    await user.keyboard(' ');
    await flushMicrotasks();

    expect(onClick).toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
  });

  it.each([{ press: 'mouse' }, { press: 'Enter' }])(
    'preserves focus moved by onClick after $press activation',
    async ({ press }) => {
      const user = userEvent.setup();
      render(() => (
        <>
          <Menu.Root>
            <Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup finalFocus={false}>
                  <Menu.Item onClick={() => screen.getByRole('textbox').focus()}>
                    Focus editor
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <textarea aria-label="Editor" />
        </>
      ));
      await flushMicrotasks();

      await user.click(screen.getByRole('button', { name: 'Open' }));
      await flushMicrotasks();
      const item = await screen.findByRole('menuitem');
      expect(screen.getByRole('textbox')).not.toHaveFocus();

      if (press === 'Enter') {
        item.focus();
        await flushMicrotasks();
        await user.keyboard('{Enter}');
      } else {
        await user.click(item);
      }
      await flushMicrotasks();

      expect(screen.queryByRole('menuitem')).toBe(null);
      expect(screen.getByRole('textbox')).toHaveFocus();
    },
  );
});
