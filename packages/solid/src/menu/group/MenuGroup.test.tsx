import { createRenderer , describeConformance } from '#test-utils';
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

describe('<Menu.Group />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders role="group" labelled by the group label', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Group data-testid="group">
                <Menu.GroupLabel data-testid="label">Label</Menu.GroupLabel>
                <Menu.Item>1</Menu.Item>
              </Menu.Group>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const group = screen.getByTestId('group');
    const label = screen.getByTestId('label');
    expect(group).toHaveAttribute('role', 'group');
    expect(label.id).not.toBe('');
    expect(group).toHaveAttribute('aria-labelledby', label.id);
    expect(label).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders a group without a label', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Group data-testid="group">
                <Menu.Item>1</Menu.Item>
              </Menu.Group>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    expect(screen.getByTestId('group')).not.toHaveAttribute('aria-labelledby');
  });

  describeConformance(
    (props) => <Menu.Group {...props} />,
    () => ({
      render,
      refInstanceof: window.HTMLDivElement,
    }),
  );

  const { render: renderUpstream } = createRenderer();
  it('renders a div with the `group` role', async () => {
    await renderUpstream(() => <Menu.Group />);
    expect(screen.getByRole('group')).toBeVisible();
  });
});
