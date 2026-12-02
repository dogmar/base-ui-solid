import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Autocomplete } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

interface TestAutocompleteProps {
  rootProps?: Record<string, any> | undefined;
}

function BasicAutocomplete(props: TestAutocompleteProps): JSX.Element {
  return (
    <Autocomplete.Root items={['apple', 'banana', 'cherry']} {...(props.rootProps ?? {})}>
      <Autocomplete.Input data-testid="input" />
      <Autocomplete.Portal>
        <Autocomplete.Positioner>
          <Autocomplete.Popup>
            <Autocomplete.List data-testid="list">
              {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}

describe('<Autocomplete.Root />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describe('aria attributes', () => {
    it('sets combobox aria attributes on the input', () => {
      render(() => <BasicAutocomplete />);
      const input = screen.getByTestId('input');

      expect(input).toHaveAttribute('role', 'combobox');
      expect(input).toHaveAttribute('aria-expanded', 'false');
      expect(input).toHaveAttribute('aria-haspopup', 'listbox');
      expect(input).toHaveAttribute('aria-autocomplete', 'list');
    });

    it('reflects the mode in aria-autocomplete', () => {
      render(() => <BasicAutocomplete rootProps={{ mode: 'both' }} />);
      expect(screen.getByTestId('input')).toHaveAttribute('aria-autocomplete', 'both');
    });

    it('exposes aria-autocomplete="none" when readOnly', () => {
      render(() => <BasicAutocomplete rootProps={{ readOnly: true }} />);
      expect(screen.getByTestId('input')).toHaveAttribute('aria-autocomplete', 'none');
    });
  });

  describe('open state', () => {
    it('does not open when clicking the input by default', async () => {
      const user = userEvent.setup();
      render(() => <BasicAutocomplete />);

      await user.click(screen.getByTestId('input'));
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('opens when clicking the input with openOnInputClick', async () => {
      const user = userEvent.setup();
      render(() => <BasicAutocomplete rootProps={{ openOnInputClick: true }} />);

      await user.click(screen.getByTestId('input'));
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toBeVisible();
    });

    it('opens when typing and filters the items', async () => {
      const user = userEvent.setup();
      render(() => <BasicAutocomplete />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('ban');
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toBeVisible();
      expect(screen.getByText('banana')).not.toBeNull();
      expect(screen.queryByText('apple')).toBeNull();
    });

    it('closes on Escape and keeps the typed value', async () => {
      const user = userEvent.setup();
      render(() => <BasicAutocomplete />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      await user.click(input);
      await user.keyboard('ban');
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toBeVisible();

      await user.keyboard('{Escape}');
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
      expect(input.value).toBe('ban');
    });
  });

  describe('value', () => {
    it('calls onValueChange as the user types', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <BasicAutocomplete rootProps={{ onValueChange }} />);
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('ab');
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalled();
      expect(onValueChange.mock.calls.at(-1)![0]).toBe('ab');
      expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('input-change');
    });

    it('fills the input when an item is pressed', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <BasicAutocomplete rootProps={{ onValueChange }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      await user.click(input);
      await user.keyboard('ban');
      await flushMicrotasks();

      await user.click(screen.getByText('banana'));
      await flushMicrotasks();

      expect(input.value).toBe('banana');
      expect(onValueChange.mock.calls.at(-1)![0]).toBe('banana');
      expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('fills the input when selecting with Enter', async () => {
      const user = userEvent.setup();
      render(() => <BasicAutocomplete />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      await user.click(input);
      await user.keyboard('ban');
      await flushMicrotasks();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant');
      });
      await user.keyboard('{Enter}');
      await flushMicrotasks();

      expect(input.value).toBe('banana');
    });

    it('supports a controlled value', async () => {
      const [value, setValue] = createSignal('app');
      render(() => <BasicAutocomplete rootProps={{ value: value() }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      expect(input.value).toBe('app');

      setValue('cherry');
      await flushMicrotasks();

      expect(input.value).toBe('cherry');
    });

    it('treats a controlled null value as an empty query', async () => {
      render(() => <BasicAutocomplete rootProps={{ value: null as any }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;
      expect(input.value).toBe('');
    });

    it('supports defaultValue', () => {
      render(() => <BasicAutocomplete rootProps={{ defaultValue: 'che' }} />);
      expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('che');
    });
  });

  describe('prop: autoHighlight', () => {
    it('highlights the first item when typing and keeps it during filtering', async () => {
      const user = userEvent.setup();
      render(() => <BasicAutocomplete rootProps={{ autoHighlight: true }} />);
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('b');
      await flushMicrotasks();

      const option = screen.getByText('banana');
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant', option.id);
      });

      await user.keyboard('a');
      await flushMicrotasks();

      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant', screen.getByText('banana').id);
      });
    });

    it('does not highlight on open via arrow key initially without autoHighlight', async () => {
      const user = userEvent.setup();
      render(() => <BasicAutocomplete />);
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toBeVisible();
      expect(input).not.toHaveAttribute('aria-activedescendant');
    });
  });

  describe('prop: mode', () => {
    it('mode="none": items are static (not filtered)', async () => {
      const user = userEvent.setup();
      render(() => <BasicAutocomplete rootProps={{ mode: 'none' }} />);
      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('zzz');
      await flushMicrotasks();

      expect(screen.getByText('apple')).not.toBeNull();
      expect(screen.getByText('banana')).not.toBeNull();
      expect(screen.getByText('cherry')).not.toBeNull();
    });

    it('mode="inline": static items with inline completion of the highlighted item', async () => {
      const user = userEvent.setup();
      render(() => <BasicAutocomplete rootProps={{ mode: 'inline' }} />);
      const input = screen.getByTestId('input') as HTMLInputElement;

      input.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      // All items remain rendered.
      expect(screen.getAllByRole('option')).toHaveLength(3);

      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(input.value).toBe('apple');
      });
    });

    it('mode="inline": does not write the inline value when readOnly', async () => {
      const user = userEvent.setup();
      render(() => (
        <BasicAutocomplete rootProps={{ mode: 'inline', readOnly: true, defaultOpen: true }} />
      ));
      const input = screen.getByTestId('input') as HTMLInputElement;

      input.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      expect(input.value).toBe('');
    });
  });

  describe('onItemHighlighted', () => {
    it('reports keyboard highlights', async () => {
      const user = userEvent.setup();
      const onItemHighlighted = vi.fn();
      render(() => <BasicAutocomplete rootProps={{ onItemHighlighted }} />);
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('a');
      await flushMicrotasks();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(onItemHighlighted).toHaveBeenCalled();
      });
      const call = onItemHighlighted.mock.calls.at(-1)!;
      expect(call[0]).toBe('apple');
      expect(call[1].reason).toBe('keyboard');
    });
  });

  describe('form integration', () => {
    it('submits the typed input value when name is provided on Autocomplete.Root', async () => {
      const user = userEvent.setup();
      const { container } = render(() => (
        <form data-testid="form">
          <BasicAutocomplete rootProps={{ name: 'search' }} />
        </form>
      ));
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('ban');
      await flushMicrotasks();

      // eslint-disable-next-line testing-library/no-container -- Inspect native form serialization through the rendered form.
      const formData = new FormData(container.querySelector('form')!);
      expect(formData.get('search')).toBe('ban');
    });
  });

  describe('disabled', () => {
    it('does not open when typing while disabled', async () => {
      const user = userEvent.setup();
      render(() => <BasicAutocomplete rootProps={{ disabled: true }} />);
      const input = screen.getByTestId('input');

      expect(input).toHaveAttribute('disabled');

      input.focus();
      await user.keyboard('a');
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });
  });

  describe('clear button', () => {
    it('clears the typed value', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <Autocomplete.Root items={['apple', 'banana']} onValueChange={onValueChange}>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Clear data-testid="clear" />
        </Autocomplete.Root>
      ));
      const input = screen.getByTestId('input') as HTMLInputElement;

      input.focus();
      await user.keyboard('ab');
      await flushMicrotasks();

      expect(screen.getByTestId('clear')).toBeVisible();

      await user.click(screen.getByTestId('clear'));
      await flushMicrotasks();

      expect(input.value).toBe('');
      expect(onValueChange.mock.calls.at(-1)![0]).toBe('');
      expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('clear-press');
    });
  });

  describe('Autocomplete.Value', () => {
    it('renders the current input value', async () => {
      const user = userEvent.setup();
      render(() => (
        <Autocomplete.Root items={['apple']}>
          <Autocomplete.Input data-testid="input" />
          <span data-testid="value">
            <Autocomplete.Value />
          </span>
        </Autocomplete.Root>
      ));
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('ap');
      await flushMicrotasks();

      expect(screen.getByTestId('value').textContent).toBe('ap');
    });

    it('supports a function child', async () => {
      const user = userEvent.setup();
      render(() => (
        <Autocomplete.Root items={['apple']}>
          <Autocomplete.Input data-testid="input" />
          <span data-testid="value">
            <Autocomplete.Value>{(value: string) => `query: ${value}`}</Autocomplete.Value>
          </span>
        </Autocomplete.Root>
      ));
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('x');
      await flushMicrotasks();

      expect(screen.getByTestId('value').textContent).toBe('query: x');
    });
  });

  describe('empty state', () => {
    it('shows Autocomplete.Empty when nothing matches', async () => {
      const user = userEvent.setup();
      render(() => (
        <Autocomplete.Root items={['apple', 'banana']}>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.Empty data-testid="empty">No results</Autocomplete.Empty>
                <Autocomplete.List>
                  {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('zzz');
      await flushMicrotasks();

      // The live-region marker (a zero-width word joiner) may still be appended.
      expect(screen.getByTestId('empty').textContent).toContain('No results');
    });
  });

  describe('groups', () => {
    it('renders and filters grouped items', async () => {
      const user = userEvent.setup();
      const groups = [
        { value: 'fruits', items: ['apple', 'banana'] },
        { value: 'vegetables', items: ['carrot'] },
      ];

      render(() => (
        <Autocomplete.Root items={groups}>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(group: { value: string; items: string[] }) => (
                    <Autocomplete.Group items={group.items}>
                      <Autocomplete.GroupLabel>{group.value}</Autocomplete.GroupLabel>
                      <Autocomplete.Collection>
                        {(item: string) => (
                          <Autocomplete.Item value={item}>{item}</Autocomplete.Item>
                        )}
                      </Autocomplete.Collection>
                    </Autocomplete.Group>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));
      const input = screen.getByTestId('input');

      input.focus();
      await user.keyboard('a');
      await flushMicrotasks();

      expect(screen.getAllByRole('group')).toHaveLength(2);

      await user.keyboard('pple');
      await flushMicrotasks();

      expect(screen.getAllByRole('group')).toHaveLength(1);
      expect(screen.getByText('apple')).not.toBeNull();
      expect(screen.queryByText('carrot')).toBeNull();
    });
  });

  describe('Space key', () => {
    it('fills the input with the highlighted item on Space while the input is empty', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <Autocomplete.Root items={['alpha', 'beta']} onValueChange={onValueChange}>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));
      await flushMicrotasks();

      const input = screen.getByRole<HTMLInputElement>('combobox');
      await user.click(input);
      await user.keyboard('{ArrowDown}');
      const alpha = await screen.findByRole('option', { name: 'alpha' });
      await user.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(alpha).toHaveAttribute('data-highlighted');
      });
      expect(input.value).toBe('');

      await user.keyboard(' ');
      await flushMicrotasks();

      expect(input.value).toBe('alpha');
      expect(onValueChange.mock.lastCall?.[0]).toBe('alpha');
    });
  });
});
