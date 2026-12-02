import { captureRenderError, describeConformance } from '#test-utils';
import { describe, it, expect } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Collapsible } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
}

describe('<Collapsible.Trigger />', () => {
  it('throws when rendered outside a Collapsible.Root', async () => {
    expect(await captureRenderError(() => <Collapsible.Trigger />)).toThrow(
      'Base UI: CollapsibleRootContext is missing. Collapsible parts must be placed within <Collapsible.Root>.',
    );
  });

  it('renders a button with type="button"', async () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger>Trigger</Collapsible.Trigger>
      </Collapsible.Root>
    ));
    await settle();

    const trigger = screen.getByRole('button', { name: 'Trigger' });
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('type', 'button');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders the disabled attribute when disabled', async () => {
    render(() => (
      <Collapsible.Root disabled>
        <Collapsible.Trigger>Trigger</Collapsible.Trigger>
      </Collapsible.Root>
    ));
    await settle();

    const trigger = screen.getByRole('button', { name: 'Trigger' });
    expect(trigger).toBeDisabled();
    expect(trigger).not.toHaveAttribute('aria-disabled');
  });

  it('stays disabled when the root is disabled and `disabled={false}` is passed', async () => {
    const onOpenChange = vi.fn();
    render(() => (
      <Collapsible.Root disabled onOpenChange={onOpenChange}>
        <Collapsible.Trigger disabled={false}>Trigger</Collapsible.Trigger>
      </Collapsible.Root>
    ));
    await settle();

    const trigger = screen.getByRole('button', { name: 'Trigger' });
    expect(trigger).toBeDisabled();

    await userEvent.click(trigger);
    await settle();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('adds data-disabled when only the trigger is disabled', async () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger disabled>Trigger</Collapsible.Trigger>
      </Collapsible.Root>
    ));
    await settle();

    expect(screen.getByRole('button', { name: 'Trigger' })).toHaveAttribute('data-disabled');
  });

  it('removes a disabled non-native trigger from the tab order', async () => {
    render(() => (
      <Collapsible.Root disabled>
        <Collapsible.Trigger nativeButton={false} render={(props) => <span {...props} />}>
          Trigger
        </Collapsible.Trigger>
      </Collapsible.Root>
    ));
    await settle();

    const trigger = screen.getByRole('button', { name: 'Trigger' });
    expect(trigger).toHaveAttribute('aria-disabled', 'true');
    expect(trigger).toHaveAttribute('tabindex', '-1');
    expect(trigger).not.toHaveAttribute('disabled');

    await userEvent.keyboard('[Tab]');
    expect(trigger).not.toHaveFocus();
  });

  it('forwards the id prop', async () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger id="custom-trigger-id">Trigger</Collapsible.Trigger>
      </Collapsible.Root>
    ));
    await settle();

    expect(screen.getByRole('button', { name: 'Trigger' })).toHaveAttribute(
      'id',
      'custom-trigger-id',
    );
  });

  it('supports the render prop with a non-native button', async () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger nativeButton={false} render={(props) => <span {...props} />}>
          Trigger
        </Collapsible.Trigger>
      </Collapsible.Root>
    ));
    await settle();

    const trigger = screen.getByRole('button', { name: 'Trigger' });
    expect(trigger.tagName).toBe('SPAN');
    expect(trigger).toHaveAttribute('tabindex', '0');
  });

  describeConformance(
    (props) => <Collapsible.Trigger {...props} />,
    () => ({
      refInstanceof: window.HTMLButtonElement,
      testRenderPropWith: 'button',
      button: true,
      render: (node) => render(() => <Collapsible.Root>{node()}</Collapsible.Root>),
    }),
  );
});
