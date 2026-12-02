import { describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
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

describe('<Menu.LinkItem />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders an anchor with role="menuitem"', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.LinkItem data-testid="link" href="#test">
                Link
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const link = screen.getByTestId('link');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('role', 'menuitem');
    expect(link).toHaveAttribute('href', '#test');
  });

  it('participates in keyboard navigation and does not close the menu by default', async () => {
    const onClick = vi.fn((event: MouseEvent) => event.preventDefault());
    const user = userEvent.setup();
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item data-testid="item">1</Menu.Item>
              <Menu.LinkItem data-testid="link" href="#test" onClick={onClick}>
                Link
              </Menu.LinkItem>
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

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    const link = screen.getByTestId('link');
    await waitFor(() => {
      expect(link).toHaveFocus();
    });
    expect(link).toHaveAttribute('data-highlighted');

    fireEvent.click(link);
    await flushMicrotasks();

    expect(onClick).toHaveBeenCalled();
    expect(screen.getByRole('menu')).not.toBeNull();
  });

  describeConformance(
    (props) => <Menu.LinkItem {...props} />,
    () => ({
      refInstanceof: window.HTMLAnchorElement,
      render: (node) => {
        return render(() => <Menu.Root open>{node()}</Menu.Root>);
      },
    }),
  );
});
