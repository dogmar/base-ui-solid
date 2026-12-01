import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Menu.Portal />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('does not render the popup content while closed by default', async () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner data-testid="positioner">
            <Menu.Popup>
              <Menu.Item>1</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    expect(screen.queryByTestId('positioner')).toBeNull();
  });

  it('keeps the content mounted with keepMounted', async () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal keepMounted>
          <Menu.Positioner data-testid="positioner">
            <Menu.Popup>
              <Menu.Item>1</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('hidden');
  });

  it('renders into a custom container', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal container={container}>
          <Menu.Positioner data-testid="positioner">
            <Menu.Popup>
              <Menu.Item>1</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    expect(container.contains(screen.getByTestId('positioner'))).toBe(true);
    container.remove();
  });
});
