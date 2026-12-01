import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Combobox } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function TestCombobox(props: { rootProps?: any; triggerProps?: any }): JSX.Element {
  return (
    <Combobox.Root items={['apple', 'banana', 'cherry']} {...(props.rootProps ?? {})}>
      <Combobox.Input data-testid="input" />
      <Combobox.Trigger data-testid="trigger" {...(props.triggerProps ?? {})}>
        Open
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.List>
              {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

describe('<Combobox.Trigger />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a button with listbox popup semantics when the input is outside the popup', async () => {
    render(() => <TestCombobox />);
    await flushMicrotasks();
    const trigger = screen.getByTestId('trigger');

    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('tabindex', '-1');
    expect(trigger).not.toHaveAttribute('role');
  });

  it('opens the popup on click', async () => {
    const user = userEvent.setup();
    render(() => <TestCombobox />);
    const trigger = screen.getByTestId('trigger');

    await user.click(trigger);
    await flushMicrotasks();

    // The click hook defers opening by a frame for non-typeable elements.
    const listbox = await screen.findByRole('listbox');
    await waitFor(() => {
      expect(listbox).toBeVisible();
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', listbox.id);
  });

  it('opens the popup and focuses the input with ArrowDown', async () => {
    render(() => <TestCombobox />);
    const trigger = screen.getByTestId('trigger');
    const input = screen.getByTestId('input');

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeVisible();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(input);
    });
  });

  it('does not open while disabled', async () => {
    const user = userEvent.setup();
    render(() => <TestCombobox triggerProps={{ disabled: true }} />);
    const trigger = screen.getByTestId('trigger');

    expect(trigger).toHaveAttribute('disabled');

    await user.click(trigger);
    await flushMicrotasks();

    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('exposes data-placeholder semantics via the placeholder state', async () => {
    render(() => <TestCombobox />);
    await flushMicrotasks();
    // No selection: trigger carries the placeholder state attribute.
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-placeholder');
  });

  it('does not expose the placeholder state once a value is selected', async () => {
    render(() => <TestCombobox rootProps={{ defaultValue: 'apple' }} />);
    await flushMicrotasks();
    expect(screen.getByTestId('trigger')).not.toHaveAttribute('data-placeholder');
  });
});
