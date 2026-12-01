import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Combobox } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function TestCombobox(props: { rootProps?: any; clearProps?: any }): JSX.Element {
  return (
    <Combobox.Root items={['apple', 'banana']} {...(props.rootProps ?? {})}>
      <Combobox.Input data-testid="input" />
      <Combobox.Clear data-testid="clear" {...(props.clearProps ?? {})} />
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

describe('<Combobox.Clear />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('is not rendered without a value', () => {
    render(() => <TestCombobox />);
    expect(screen.queryByTestId('clear')).toBeNull();
  });

  it('stays mounted when keepMounted is true', () => {
    render(() => <TestCombobox clearProps={{ keepMounted: true }} />);
    expect(screen.getByTestId('clear')).toBeInTheDocument();
  });

  it('clears the selected value and refocuses the input', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(() => <TestCombobox rootProps={{ defaultValue: 'apple', onValueChange }} />);
    const input = screen.getByTestId('input') as HTMLInputElement;

    expect(input.value).toBe('apple');

    await user.click(screen.getByTestId('clear'));
    await flushMicrotasks();

    expect(input.value).toBe('');
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null);
    expect(document.activeElement).toBe(input);
  });

  it('does not clear when disabled', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(() => (
      <TestCombobox
        rootProps={{ defaultValue: 'apple', onValueChange }}
        clearProps={{ disabled: true }}
      />
    ));

    await user.click(screen.getByTestId('clear'));
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('apple');
  });

  it('does not clear when readOnly', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(() => (
      <TestCombobox rootProps={{ defaultValue: 'apple', readOnly: true, onValueChange }} />
    ));

    await user.click(screen.getByTestId('clear'));
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('is not tabbable', () => {
    render(() => <TestCombobox rootProps={{ defaultValue: 'apple' }} />);
    expect(screen.getByTestId('clear')).toHaveAttribute('tabindex', '-1');
  });
});
