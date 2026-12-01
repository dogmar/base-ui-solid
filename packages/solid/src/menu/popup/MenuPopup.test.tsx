import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Menu.Popup />', () => {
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
    expect(screen.queryByTestId('popup')).not.toBeNull();

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('popup')).toBeNull();
    });
  });
});
