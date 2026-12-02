/* eslint-disable react/jsx-fragments */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { Portal, type JSX } from '@solidjs/web';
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

function ChipsCombobox(props: { rootProps?: any }): JSX.Element {
  return (
    <Combobox.Root items={['apple', 'banana', 'cherry']} multiple {...(props.rootProps ?? {})}>
      <Combobox.Chips data-testid="chips">
        <Combobox.Value>
          {(value: string[]) => (
            <>
              {value.map((item) => (
                <Combobox.Chip data-testid={`chip-${item}`} aria-label={item}>
                  {item}
                  <Combobox.ChipRemove
                    data-testid={`remove-${item}`}
                    aria-label={`Remove ${item}`}
                  />
                </Combobox.Chip>
              ))}
            </>
          )}
        </Combobox.Value>
        <Combobox.Input data-testid="input" />
      </Combobox.Chips>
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

describe('<Combobox.Chips />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a chip per selected value', async () => {
    render(() => <ChipsCombobox rootProps={{ defaultValue: ['apple', 'banana'] }} />);
    await flushMicrotasks();

    expect(screen.getByTestId('chip-apple')).toBeInTheDocument();
    expect(screen.getByTestId('chip-banana')).toBeInTheDocument();
    expect(screen.queryByTestId('chip-cherry')).toBeNull();
  });

  it('uses the toolbar role while chips are present', async () => {
    render(() => <ChipsCombobox rootProps={{ defaultValue: ['apple'] }} />);
    await flushMicrotasks();
    expect(screen.getByTestId('chips')).toHaveAttribute('role', 'toolbar');
  });

  it('does not use the toolbar role without chips', async () => {
    render(() => <ChipsCombobox />);
    await flushMicrotasks();
    expect(screen.getByTestId('chips')).not.toHaveAttribute('role', 'toolbar');
  });

  it('navigates chips with arrow keys from the input and deletes with Backspace', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(() => (
      <ChipsCombobox rootProps={{ defaultValue: ['apple', 'banana'], onValueChange }} />
    ));
    await flushMicrotasks();
    const input = screen.getByTestId('input');

    input.focus();
    await user.keyboard('{ArrowLeft}');
    await flushMicrotasks();

    // Focus moves to the last chip.
    expect(document.activeElement).toBe(screen.getByTestId('chip-banana'));

    await user.keyboard('{ArrowLeft}');
    await flushMicrotasks();
    expect(document.activeElement).toBe(screen.getByTestId('chip-apple'));

    await user.keyboard('{Backspace}');
    await flushMicrotasks();

    expect(onValueChange).toHaveBeenCalled();
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['banana']);
  });

  it('exposes aria-disabled and aria-readonly on chips', async () => {
    render(() => (
      <ChipsCombobox rootProps={{ defaultValue: ['apple'], disabled: true, readOnly: true }} />
    ));
    await flushMicrotasks();

    const chip = screen.getByTestId('chip-apple');
    expect(chip).toHaveAttribute('aria-disabled', 'true');
    expect(chip).toHaveAttribute('aria-readonly', 'true');
  });

  it('does not remove chips while readOnly', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(() => (
      <ChipsCombobox rootProps={{ defaultValue: ['apple'], readOnly: true, onValueChange }} />
    ));
    await flushMicrotasks();

    await user.click(screen.getByTestId('remove-apple'));
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('does not focus the input when pressing content in a nested portal', async () => {
    const user = userEvent.setup();
    render(() => (
      <Combobox.Root items={['apple']} multiple>
        <Combobox.Chips>
          <Combobox.Input data-testid="input" />
          <Portal mount={document.body}>
            <div data-testid="portal" />
          </Portal>
        </Combobox.Chips>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="apple">apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));
    await flushMicrotasks();

    const input = screen.getByTestId('input');
    expect(input).not.toHaveFocus();

    await user.pointer({ keys: '[MouseLeft]', target: screen.getByTestId('portal') });
    await flushMicrotasks();

    expect(input).not.toHaveFocus();
    expect(screen.queryByRole('listbox')).toBe(null);
  });
});
