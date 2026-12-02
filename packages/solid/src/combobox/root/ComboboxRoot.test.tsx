import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Combobox } from '..';
import { Field } from '../../field';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

interface TestComboboxProps {
  rootProps?: Partial<Combobox.Root.Props<string>> | undefined;
}

function BasicCombobox(props: TestComboboxProps): JSX.Element {
  return (
    <Combobox.Root items={['apple', 'banana', 'cherry']} {...(props.rootProps ?? {})}>
      <Combobox.Input data-testid="input" />
      <Combobox.Portal>
        <Combobox.Positioner data-testid="positioner">
          <Combobox.Popup data-testid="popup">
            <Combobox.List data-testid="list">
              {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

describe('<Combobox.Root />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describe('aria attributes', () => {
    it('sets combobox aria attributes on the input when closed', async () => {
      render(() => <BasicCombobox />);
      const input = screen.getByTestId('input');

      expect(input).toHaveAttribute('role', 'combobox');
      expect(input).toHaveAttribute('aria-expanded', 'false');
      expect(input).toHaveAttribute('aria-haspopup', 'listbox');
      expect(input).toHaveAttribute('aria-autocomplete', 'list');
      expect(input).not.toHaveAttribute('aria-controls');
      expect(input).toHaveAttribute('autocomplete', 'off');
    });

    it('sets all aria attributes on the input when open', async () => {
      render(() => <BasicCombobox rootProps={{ defaultOpen: true }} />);
      await flushMicrotasks();

      const input = screen.getByTestId('input');
      const listbox = screen.getByRole('listbox');

      expect(input).toHaveAttribute('aria-expanded', 'true');
      expect(listbox.id).not.toBe('');
      expect(input).toHaveAttribute('aria-controls', listbox.id);
    });

    it('sets aria-autocomplete to none when readOnly', async () => {
      render(() => <BasicCombobox rootProps={{ readOnly: true }} />);
      expect(screen.getByTestId('input')).toHaveAttribute('aria-autocomplete', 'none');
    });

    it('sets option roles and aria-selected on items', async () => {
      render(() => <BasicCombobox rootProps={{ defaultOpen: true, defaultValue: 'banana' }} />);
      await flushMicrotasks();

      const options = screen.getAllByRole('option');
      expect(options).toHaveLength(3);
      expect(options[1]).toHaveAttribute('aria-selected', 'true');
      expect(options[0]).toHaveAttribute('aria-selected', 'false');
    });

    it('sets aria-multiselectable on the listbox in multiple mode', async () => {
      render(() => <BasicCombobox rootProps={{ defaultOpen: true, multiple: true } as any} />);
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');
    });
  });

  describe('open state', () => {
    it('opens the popup when typing into the input', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox />);
      const input = screen.getByTestId('input');

      expect(screen.queryByRole('listbox')).toBeNull();

      await user.click(input);
      await user.keyboard('a');
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toBeVisible();
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    it('opens the popup when clicking the input by default', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox />);

      await user.click(screen.getByTestId('input'));
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toBeVisible();
    });

    it('does not open on click when openOnInputClick is false', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox rootProps={{ openOnInputClick: false }} />);

      await user.click(screen.getByTestId('input'));
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('closes the popup on Escape', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toBeVisible();

      await user.keyboard('{Escape}');
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('calls onOpenChange with reason input-change when typing opens the popup', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      render(() => <BasicCombobox rootProps={{ onOpenChange }} />);
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('a');
      await flushMicrotasks();

      expect(onOpenChange).toHaveBeenCalled();
      expect(onOpenChange.mock.calls[0][0]).toBe(true);
      expect(onOpenChange.mock.calls[0][1].reason).toBe('input-change');
    });

    it('respects controlled open={false}', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox rootProps={{ open: false }} />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('a');
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('renders open when defaultOpen is true', async () => {
      render(() => <BasicCombobox rootProps={{ defaultOpen: true }} />);
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByRole('listbox')).toBeVisible();
      });
    });
  });

  describe('filtering', () => {
    it('filters items as the user types', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('ban');
      await flushMicrotasks();

      expect(screen.getByText('banana')).not.toBeNull();
      expect(screen.queryByText('apple')).toBeNull();
      expect(screen.queryByText('cherry')).toBeNull();
    });

    it('shows all items when the query is empty', async () => {
      render(() => <BasicCombobox rootProps={{ defaultOpen: true }} />);
      await flushMicrotasks();

      expect(screen.getByText('apple')).not.toBeNull();
      expect(screen.getByText('banana')).not.toBeNull();
      expect(screen.getByText('cherry')).not.toBeNull();
    });

    it('matches case-insensitively via the collator filter', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('BAN');
      await flushMicrotasks();

      expect(screen.getByText('banana')).not.toBeNull();
      expect(screen.queryByText('apple')).toBeNull();
    });

    it('supports a custom filter function', async () => {
      const user = userEvent.setup();
      render(() => (
        <Combobox.Root
          items={['apple', 'banana', 'cherry']}
          filter={(item: string, query: string) => item.endsWith(query)}
        >
          <Combobox.Input data-testid="input" />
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
      ));
      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('y');
      await flushMicrotasks();

      expect(screen.getByText('cherry')).not.toBeNull();
      expect(screen.queryByText('apple')).toBeNull();
      expect(screen.queryByText('banana')).toBeNull();
    });

    it('disables filtering when filter={null}', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox rootProps={{ filter: null }} />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('zzz');
      await flushMicrotasks();

      expect(screen.getByText('apple')).not.toBeNull();
      expect(screen.getByText('banana')).not.toBeNull();
      expect(screen.getByText('cherry')).not.toBeNull();
    });

    it('limits the number of rendered items with the limit prop', async () => {
      render(() => <BasicCombobox rootProps={{ defaultOpen: true, limit: 2 }} />);
      await flushMicrotasks();

      expect(screen.getAllByRole('option')).toHaveLength(2);
    });

    it('shows all items when the query matches the current selection', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox rootProps={{ defaultValue: 'apple' }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      expect(input.value).toBe('apple');

      await user.click(input);
      await flushMicrotasks();

      expect(screen.getByText('apple')).not.toBeNull();
      expect(screen.getByText('banana')).not.toBeNull();
      expect(screen.getByText('cherry')).not.toBeNull();
    });
  });

  describe('empty state', () => {
    it('renders Combobox.Empty children only when the filtered list is empty', async () => {
      const user = userEvent.setup();
      render(() => (
        <Combobox.Root items={['apple', 'banana']}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));
      const input = screen.getByTestId('input');

      await user.click(input);
      await flushMicrotasks();

      expect(screen.getByTestId('empty').textContent).toBe('');

      await user.keyboard('zzz');
      await flushMicrotasks();

      expect(screen.getByTestId('empty').textContent).toContain('No results');
      expect(screen.getByTestId('empty')).toHaveAttribute('role', 'status');
      expect(screen.getByTestId('empty')).toHaveAttribute('aria-live', 'polite');
    });
  });

  describe('highlight', () => {
    it('moves aria-activedescendant with ArrowDown without moving DOM focus', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await flushMicrotasks();

      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      const options = screen.getAllByRole('option');
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant', options[0].id);
      });
      expect(document.activeElement).toBe(input);

      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant', options[1].id);
      });
      expect(document.activeElement).toBe(input);
    });

    it('marks the highlighted item with data-highlighted', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await flushMicrotasks();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      const options = screen.getAllByRole('option');
      await waitFor(() => {
        expect(options[0]).toHaveAttribute('data-highlighted');
      });
    });

    it('calls onItemHighlighted when the highlight moves', async () => {
      const user = userEvent.setup();
      const onItemHighlighted = vi.fn();
      render(() => <BasicCombobox rootProps={{ onItemHighlighted }} />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await flushMicrotasks();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(onItemHighlighted).toHaveBeenCalled();
      });
      const lastCall = onItemHighlighted.mock.calls.at(-1)!;
      expect(lastCall[0]).toBe('apple');
      expect(lastCall[1].reason).toBe('keyboard');
    });

    it('highlights the first item while typing with autoHighlight', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox rootProps={{ autoHighlight: true }} />);
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('ban');
      await flushMicrotasks();

      const option = screen.getByText('banana');
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant', option.id);
      });
    });
  });

  describe('selection', () => {
    it('selects the highlighted item on Enter and closes the popup', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <BasicCombobox rootProps={{ onValueChange }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      await user.click(input);
      await flushMicrotasks();
      await user.keyboard('{ArrowDown}{Enter}');
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0][0]).toBe('apple');
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press');
      expect(screen.queryByRole('listbox')).toBeNull();
      expect(input.value).toBe('apple');
    });

    it('selects an item on click', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <BasicCombobox rootProps={{ onValueChange }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      await user.click(input);
      await flushMicrotasks();

      await user.click(screen.getByText('banana'));
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0][0]).toBe('banana');
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press');
      expect(input.value).toBe('banana');
      expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('supports uncontrolled defaultValue', async () => {
      render(() => <BasicCombobox rootProps={{ defaultValue: 'cherry' }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;
      expect(input.value).toBe('cherry');
    });

    it('supports controlled value', async () => {
      const [value, setValue] = createSignal<string | null>('apple');
      render(() => <BasicCombobox rootProps={{ value: value() }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      expect(input.value).toBe('apple');

      setValue('banana');
      await flushMicrotasks();

      expect(input.value).toBe('banana');
    });

    it('does not change the value when canceled via eventDetails.cancel()', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn((_value: unknown, eventDetails: any) => {
        eventDetails.cancel();
      });
      render(() => <BasicCombobox rootProps={{ onValueChange }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      await user.click(input);
      await flushMicrotasks();
      await user.click(screen.getByText('banana'));
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalled();
      expect(input.value).toBe('');
    });

    it('resets the input to the selected value when closing without a new selection', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox rootProps={{ defaultValue: 'apple' }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      await user.click(input);
      await user.keyboard('{Backspace}{Backspace}');
      await flushMicrotasks();

      await user.keyboard('{Escape}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(input.value).toBe('apple');
      });
    });

    it('clears a single selection when clearing the input (input outside popup)', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <BasicCombobox rootProps={{ defaultValue: 'apple', onValueChange }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      await user.click(input);
      await user.clear(input);
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalled();
      expect(onValueChange.mock.calls.at(-1)![0]).toBe(null);
    });
  });

  describe('controlled inputValue', () => {
    it('respects the inputValue prop', async () => {
      const [inputValue, setInputValue] = createSignal('app');
      render(() => <BasicCombobox rootProps={{ inputValue: inputValue() }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      expect(input.value).toBe('app');

      setInputValue('banana');
      await flushMicrotasks();

      expect(input.value).toBe('banana');
    });

    it('calls onInputValueChange with reason input-change when typing', async () => {
      const user = userEvent.setup();
      const onInputValueChange = vi.fn();
      render(() => <BasicCombobox rootProps={{ onInputValueChange }} />);
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('a');
      await flushMicrotasks();

      expect(onInputValueChange).toHaveBeenCalled();
      expect(onInputValueChange.mock.calls[0][0]).toBe('a');
      expect(onInputValueChange.mock.calls[0][1].reason).toBe('input-change');
    });

    it('supports defaultInputValue', () => {
      render(() => <BasicCombobox rootProps={{ defaultInputValue: 'che' }} />);
      expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('che');
    });
  });

  describe('keyboard interaction', () => {
    it('opens the popup with ArrowDown', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox />);
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toBeVisible();
    });

    it('Escape on a closed popup clears the input and selection', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <BasicCombobox rootProps={{ defaultValue: 'apple', onValueChange }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      expect(input.value).toBe('apple');

      input.focus();
      await user.keyboard('{Escape}');
      await flushMicrotasks();

      expect(input.value).toBe('');
      expect(onValueChange).toHaveBeenCalled();
      expect(onValueChange.mock.calls.at(-1)![0]).toBe(null);
      expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('escape-key');
    });

    it('closes the popup on Enter when nothing is highlighted', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toBeVisible();

      await user.keyboard('{Enter}');
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });
  });

  describe('multiple selection', () => {
    function MultipleCombobox(props: { rootProps?: any }): JSX.Element {
      return (
        <Combobox.Root items={['apple', 'banana', 'cherry']} multiple {...(props.rootProps ?? {})}>
          <Combobox.Chips data-testid="chips">
            <Combobox.Value>
              {(value: string[]) => (
                <>
                  {value.map((item) => (
                    <Combobox.Chip data-testid={`chip-${item}`}>
                      {item}
                      <Combobox.ChipRemove data-testid={`remove-${item}`} />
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

    it('keeps the popup open after selecting an item', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <MultipleCombobox rootProps={{ onValueChange }} />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await flushMicrotasks();

      await user.click(screen.getByText('apple'));
      await flushMicrotasks();

      expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['apple']);
      expect(screen.getByRole('listbox')).toBeVisible();

      await user.click(screen.getByText('banana'));
      await flushMicrotasks();

      expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['apple', 'banana']);
    });

    it('toggles an already selected item off', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <MultipleCombobox rootProps={{ defaultValue: ['apple'], onValueChange }} />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await flushMicrotasks();

      const appleOption = screen
        .getAllByRole('option')
        .find((option) => option.textContent === 'apple')!;
      await user.click(appleOption);
      await flushMicrotasks();

      expect(onValueChange.mock.calls.at(-1)![0]).toEqual([]);
    });

    it('renders chips for selected values and removes them with ChipRemove', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <MultipleCombobox rootProps={{ defaultValue: ['apple', 'banana'], onValueChange }} />
      ));

      expect(screen.getByTestId('chip-apple')).toBeVisible();
      expect(screen.getByTestId('chip-banana')).toBeVisible();

      await user.click(screen.getByTestId('remove-apple'));
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalled();
      expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['banana']);
      expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('chip-remove-press');
      expect(screen.queryByTestId('chip-apple')).toBeNull();
    });

    it('removes the last value with Backspace when the input is empty', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <MultipleCombobox rootProps={{ defaultValue: ['apple', 'banana'], onValueChange }} />
      ));
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('{Backspace}');
      await flushMicrotasks();

      expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['apple']);
    });

    it('creates one hidden input per selected value for form submission', async () => {
      const { container } = render(() => (
        <MultipleCombobox rootProps={{ name: 'fruits', defaultValue: ['apple', 'banana'] }} />
      ));
      await flushMicrotasks();

      // eslint-disable-next-line testing-library/no-container -- Hidden inputs have no accessible role; inspect the native form control.
      const hiddenInputs = container.querySelectorAll('input[type="hidden"][name="fruits"]');
      expect(hiddenInputs).toHaveLength(2);
      expect((hiddenInputs[0] as HTMLInputElement).value).toBe('apple');
      expect((hiddenInputs[1] as HTMLInputElement).value).toBe('banana');
    });
  });

  describe('clear button', () => {
    it('clears the value and input when clicked', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <Combobox.Root
          items={['apple', 'banana']}
          defaultValue="apple"
          onValueChange={onValueChange}
        >
          <Combobox.Input data-testid="input" />
          <Combobox.Clear data-testid="clear" />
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
      ));
      const input = screen.getByTestId('input') as HTMLInputElement;

      expect(input.value).toBe('apple');

      await user.click(screen.getByTestId('clear'));
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalled();
      expect(onValueChange.mock.calls.at(-1)![0]).toBe(null);
      expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('clear-press');
      expect(input.value).toBe('');
    });

    it('is hidden when there is no value and visible when there is one', async () => {
      const user = userEvent.setup();
      render(() => (
        <Combobox.Root items={['apple', 'banana']}>
          <Combobox.Input data-testid="input" />
          <Combobox.Clear data-testid="clear" />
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
      ));

      expect(screen.queryByTestId('clear')).toBeNull();

      const input = screen.getByTestId('input');
      await user.click(input);
      await flushMicrotasks();
      await user.click(screen.getByText('banana'));
      await flushMicrotasks();

      expect(screen.getByTestId('clear')).toBeVisible();
    });
  });

  describe('groups', () => {
    it('renders grouped items with group roles and labels', async () => {
      const groups = [
        { value: 'fruits', items: ['apple', 'banana'] },
        { value: 'vegetables', items: ['carrot'] },
      ];

      render(() => (
        <Combobox.Root items={groups} defaultOpen>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: { value: string; items: string[] }) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));
      await flushMicrotasks();

      const groupElements = screen.getAllByRole('group');
      expect(groupElements).toHaveLength(2);
      expect(screen.getAllByRole('option')).toHaveLength(3);

      const fruitsLabel = screen.getByText('fruits');
      expect(groupElements[0]).toHaveAttribute('aria-labelledby', fruitsLabel.id);
    });

    it('filters items within groups', async () => {
      const user = userEvent.setup();
      const groups = [
        { value: 'fruits', items: ['apple', 'banana'] },
        { value: 'vegetables', items: ['carrot'] },
      ];

      render(() => (
        <Combobox.Root items={groups}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: { value: string; items: string[] }) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);
      await user.keyboard('car');
      await flushMicrotasks();

      expect(screen.getByText('carrot')).not.toBeNull();
      expect(screen.queryByText('apple')).toBeNull();
      expect(screen.getAllByRole('group')).toHaveLength(1);
    });
  });

  describe('disabled', () => {
    it('disables the input and does not open on click', async () => {
      const user = userEvent.setup();
      render(() => <BasicCombobox rootProps={{ disabled: true }} />);
      const input = screen.getByTestId('input');

      expect(input).toHaveAttribute('disabled');

      await user.click(input);
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('does not select a disabled item', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <Combobox.Root onValueChange={onValueChange} defaultOpen>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="a" disabled>
                    a
                  </Combobox.Item>
                  <Combobox.Item value="b">b</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));
      await flushMicrotasks();

      const disabledItem = screen.getByText('a');
      expect(disabledItem).toHaveAttribute('data-disabled');

      await user.click(disabledItem);
      await flushMicrotasks();

      expect(onValueChange).not.toHaveBeenCalled();
    });
  });

  describe('readOnly', () => {
    it('does not commit a value on item click', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <BasicCombobox rootProps={{ readOnly: true, defaultOpen: true, onValueChange }} />
      ));
      await flushMicrotasks();

      await user.click(screen.getByText('apple'));
      await flushMicrotasks();

      expect(onValueChange).not.toHaveBeenCalled();
    });
  });

  describe('form integration', () => {
    it('serializes a single selection into the hidden input', async () => {
      const { container } = render(() => (
        <BasicCombobox rootProps={{ name: 'fruit', defaultValue: 'banana' }} />
      ));
      await flushMicrotasks();

      // eslint-disable-next-line testing-library/no-container -- Hidden inputs have no accessible role; inspect the native form control.
      const hidden = container.querySelector('input[name="fruit"]') as HTMLInputElement;
      expect(hidden).not.toBeNull();
      expect(hidden.value).toBe('banana');
    });

    it('uses itemToStringValue for form serialization', async () => {
      const items = [
        { id: 1, label: 'Apple' },
        { id: 2, label: 'Banana' },
      ];
      const { container } = render(() => (
        <Combobox.Root
          name="fruit"
          items={items}
          defaultValue={items[1]}
          itemToStringValue={(item: { id: number; label: string }) => String(item.id)}
          itemToStringLabel={(item: { id: number; label: string }) => item.label}
        >
          <Combobox.Input data-testid="input" />
        </Combobox.Root>
      ));
      await flushMicrotasks();

      // eslint-disable-next-line testing-library/no-container -- Hidden inputs have no accessible role; inspect the native form control.
      const hidden = container.querySelector('input[name="fruit"]') as HTMLInputElement;
      expect(hidden.value).toBe('2');
    });

    it('marks the field dirty and filled within Field.Root', async () => {
      const user = userEvent.setup();
      render(() => (
        <Field.Root>
          <BasicCombobox />
        </Field.Root>
      ));
      const input = screen.getByTestId('input');

      await user.click(input);
      await flushMicrotasks();
      await user.click(screen.getByText('apple'));
      await flushMicrotasks();

      await waitFor(() => {
        expect(input).toHaveAttribute('data-filled');
      });
      expect(input).toHaveAttribute('data-dirty');
    });
  });

  describe('Combobox.Value', () => {
    it('renders the selected value label', async () => {
      render(() => (
        <Combobox.Root items={['apple', 'banana']} defaultValue="apple">
          <Combobox.Input data-testid="input" />
          <span data-testid="value">
            <Combobox.Value />
          </span>
        </Combobox.Root>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('value').textContent).toBe('apple');
    });

    it('renders the placeholder when no value is selected', async () => {
      render(() => (
        <Combobox.Root items={['apple', 'banana']}>
          <Combobox.Input data-testid="input" />
          <span data-testid="value">
            <Combobox.Value placeholder="Pick one" />
          </span>
        </Combobox.Root>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('value').textContent).toBe('Pick one');
    });
  });

  describe('individually rendered items (no items prop)', () => {
    it('selects via click and registers values from the rendered items', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <Combobox.Root onValueChange={onValueChange}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="a">a</Combobox.Item>
                  <Combobox.Item value="b">b</Combobox.Item>
                  <Combobox.Item value="c">c</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));
      const input = screen.getByTestId('input');

      await user.click(input);
      await flushMicrotasks();

      await user.click(screen.getByText('b'));
      await flushMicrotasks();

      expect(onValueChange.mock.calls.at(-1)![0]).toBe('b');
    });

    it('navigates and selects with the keyboard', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <Combobox.Root onValueChange={onValueChange}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="a">a</Combobox.Item>
                  <Combobox.Item value="b">b</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      // Opening via ArrowDown auto-highlights the first item once the list populates.
      const options = screen.getAllByRole('option');
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant', options[0].id);
      });

      await user.keyboard('{ArrowDown}{Enter}');
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalled();
      expect(onValueChange.mock.calls.at(-1)![0]).toBe('b');
    });
  });

  describe('multiple selection anchor', () => {
    it('anchors the highlight to the first selected item in rendered order regardless of value order', async () => {
      // `apple` renders first but sits in the middle of the value array, so neither end of
      // that array points at it and only the rendered order does.
      const user = userEvent.setup();
      render(() => (
        <BasicCombobox
          rootProps={{ multiple: true, defaultValue: ['banana', 'apple', 'cherry'] } as any}
        />
      ));
      await flushMicrotasks();

      const input = screen.getByTestId('input');
      await user.click(input);
      const appleItem = await screen.findByRole('option', { name: 'apple' });

      await waitFor(() => {
        expect(appleItem).toHaveAttribute('data-highlighted');
      });
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant', appleItem.id);
      });
      expect(screen.getByRole('option', { name: 'banana' })).not.toHaveAttribute(
        'data-highlighted',
      );
      expect(screen.getByRole('option', { name: 'cherry' })).not.toHaveAttribute(
        'data-highlighted',
      );
    });

    it('anchors the highlight to the first selected item with individually rendered items', async () => {
      const user = userEvent.setup();
      render(() => (
        <Combobox.Root multiple defaultValue={['banana', 'apple', 'cherry']}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="apple">apple</Combobox.Item>
                  <Combobox.Item value="banana">banana</Combobox.Item>
                  <Combobox.Item value="cherry">cherry</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));
      await flushMicrotasks();

      const input = screen.getByTestId('input');
      await user.click(input);
      const appleItem = await screen.findByRole('option', { name: 'apple' });

      await waitFor(() => {
        expect(appleItem).toHaveAttribute('data-highlighted');
      });
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant', appleItem.id);
      });
      expect(screen.getByRole('option', { name: 'banana' })).not.toHaveAttribute(
        'data-highlighted',
      );
      expect(screen.getByRole('option', { name: 'cherry' })).not.toHaveAttribute(
        'data-highlighted',
      );
    });
  });
});
