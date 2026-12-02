import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function BasicMenu(props: { triggerProps?: Menu.Trigger.Props | undefined }): JSX.Element {
  return (
    <Menu.Root>
      <Menu.Trigger data-testid="trigger" {...(props.triggerProps ?? {})}>
        Toggle
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.Item>1</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

describe('<Menu.Trigger />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a native button with menu trigger attributes', async () => {
    render(() => <BasicMenu />);
    await flushMicrotasks();

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('data-popup-open');
  });

  it('applies data-popup-open and data-pressed when open', async () => {
    render(() => <BasicMenu />);
    await flushMicrotasks();

    const trigger = screen.getByTestId('trigger');
    fireEvent.click(trigger);
    await flushMicrotasks();

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('data-popup-open');
    expect(trigger).toHaveAttribute('data-pressed');
  });

  it('does not open the menu when disabled', async () => {
    render(() => <BasicMenu triggerProps={{ disabled: true }} />);
    await flushMicrotasks();

    const trigger = screen.getByTestId('trigger');
    expect(trigger).toHaveAttribute('disabled');
    expect(trigger).toHaveAttribute('data-disabled');

    fireEvent.click(trigger);
    await flushMicrotasks();

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('throws when rendered without a root or handle', () => {
    expect(() => render(() => <Menu.Trigger>Toggle</Menu.Trigger>)).toThrow();
  });

  it('opens the menu via a detached trigger with a handle', async () => {
    const handle = Menu.createHandle();
    render(() => (
      <div>
        <Menu.Trigger data-testid="trigger" handle={handle}>
          Toggle
        </Menu.Trigger>
        <Menu.Root handle={handle}>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>1</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    ));
    await flushMicrotasks();

    const trigger = screen.getByTestId('trigger');
    fireEvent.click(trigger);
    await flushMicrotasks();

    expect(screen.queryByRole('menu')).not.toBeNull();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('keeps focus on the trigger when its focus guards appear', async () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup initialFocus={false}>
              <Menu.Item>1</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const trigger = screen.getByTestId('trigger');
    trigger.focus();
    expect(trigger).toHaveFocus();
    expect(document.querySelector('[data-base-ui-focus-guard]')).toBe(null);

    fireEvent.click(trigger);
    await flushMicrotasks();

    expect(screen.queryByRole('menu')).not.toBeNull();
    expect(trigger.previousElementSibling).toHaveAttribute('data-base-ui-focus-guard');
    expect(trigger).toHaveFocus();
  });
});
