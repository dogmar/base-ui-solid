import { isJSDOM , createRenderer , act } from '#test-utils';
import { fireEvent , render, screen, waitFor } from '@solidjs/testing-library';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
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
  

    it('calls onItemHighlighted when the popup auto highlights on open', async () => {
      const onItemHighlighted = vi.fn();

      const { user } = await renderUpstream(() => (
        <Autocomplete.Root
          items={['alpha', 'alpine', 'beta']}
          autoHighlight
          onItemHighlighted={onItemHighlighted}
        >
          <Autocomplete.Input data-testid="input" />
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

      const input = screen.getByTestId<HTMLInputElement>('input');
      await user.type(input, 'a');

      const firstOption = await screen.findByRole('option', { name: 'alpha' });
      expect(onItemHighlighted.mock.calls.length).toBeGreaterThan(0);

      const [value, eventDetails] = onItemHighlighted.mock.lastCall ?? [];
      expect(value).toBe('alpha');
      expect(eventDetails.reason).toBe('none');

      await waitFor(() => {
        expect(firstOption).toHaveAttribute('data-highlighted');
      });
    });
  

    it('does not highlight on open via click or when pressing arrow keys initially', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['apple', 'banana']} autoHighlight openOnInputClick>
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

      const input = screen.getByRole<HTMLInputElement>('combobox');
      fireEvent.click(input);

      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });

      await user.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });

      await user.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });

      await user.keyboard('{Escape}');
      await user.click(input);

      expect(input).not.toHaveAttribute('aria-activedescendant');

      await user.keyboard('{ArrowUp}');
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant');
      });
    });
  

    it('highlights the first item when opening via ArrowDown', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['alpha', 'beta', 'gamma']} autoHighlight>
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

      const input = screen.getByRole<HTMLInputElement>('combobox');

      await user.click(input);
      await user.keyboard('{ArrowDown}');

      const firstOption = await screen.findByRole('option', { name: 'alpha' });
      expect(firstOption).toHaveAttribute('data-highlighted');
      expect(input.getAttribute('aria-activedescendant')).toBe(firstOption.id);
    });
  

    it('links aria-activedescendant to the highlighted item after filtering', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['feature', 'fix']} autoHighlight>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByRole('combobox');
      await user.click(input);

      // Type 'f' — both items remain, first should be highlighted
      await user.type(input, 'f');
      const firstOption = screen.getByRole('option', { name: 'feature' });
      expect(firstOption).toHaveAttribute('data-highlighted');
      expect(input.getAttribute('aria-activedescendant')).toBe(firstOption.id);

      // Type 'i' — filters to "fix" and highlight should follow, with ids stable
      await user.type(input, 'i');
      const fixOption = screen.getByRole('option', { name: 'fix' });
      expect(fixOption).toHaveAttribute('data-highlighted');
      expect(input.getAttribute('aria-activedescendant')).toBe(fixOption.id);
    });
  

    it('does not highlight first/last item when pressing ArrowDown/ArrowUp initially', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['alpha', 'beta', 'gamma']}>
          <Autocomplete.Input data-testid="input" />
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

      const input = screen.getByTestId<HTMLInputElement>('input');

      await user.click(input);
      expect(input).not.toHaveAttribute('aria-activedescendant');

      await user.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });

      await user.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant');
      });
    });
  

    it('retains highlight when clearing the query with autoHighlight enabled', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['apple', 'banana', 'cherry']} autoHighlight openOnInputClick>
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

      const input = screen.getByRole<HTMLInputElement>('combobox');

      await user.click(input);
      await user.type(input, 'ban');

      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));
      expect(input).toHaveAttribute('aria-activedescendant');

      const highlightedBefore = input.getAttribute('aria-activedescendant');
      expect(highlightedBefore).not.toBe(null);

      await user.clear(input);

      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));
      expect(input.getAttribute('aria-activedescendant')).toBe(highlightedBefore);
    });
  

    it('highlights the first item immediately when behavior is "always"', async () => {
      await renderUpstream(() => (
        <Autocomplete.Root items={['alpha', 'beta', 'gamma']} autoHighlight="always" defaultOpen>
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

      const input = screen.getByRole<HTMLInputElement>('combobox');
      const firstOption = screen.getByRole('option', { name: 'alpha' });

      expect(input).toHaveAttribute('aria-activedescendant', firstOption.id);
      expect(firstOption).toHaveAttribute('data-highlighted');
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
  

    it.each(['list', 'both'] as const)(
      'mode="%s": uses the locale when applying the default filter',
      async (mode) => {
        const items = ['Isparta', 'İzmir'];

        const { user } = await renderUpstream(() => (
          <Autocomplete.Root mode={mode} items={items} locale="tr">
            <Autocomplete.Input />
            <Autocomplete.Portal>
              <Autocomplete.Positioner>
                <Autocomplete.Popup>
                  <Autocomplete.List>
                    {(item) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                  </Autocomplete.List>
                </Autocomplete.Popup>
              </Autocomplete.Positioner>
            </Autocomplete.Portal>
          </Autocomplete.Root>
        ));

        const input = screen.getByRole<HTMLInputElement>('combobox');
        await user.type(input, 'i');

        expect(screen.queryByRole('option', { name: 'Isparta' })).toBe(null);
        expect(screen.getByRole('option', { name: 'İzmir' })).not.toBe(null);
      },
    );
  

    it('mode="list" (default): no inline overlay, consumer handles filtering', async () => {
      const items = ['apple', 'banana', 'cherry'];

      const { user } = await renderUpstream(() => (
        <Autocomplete.Root mode="list" items={items}>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');

      await user.click(input);
      await user.type(input, 'a');

      expect(screen.getAllByRole('option')).toHaveLength(2); // apple, banana

      await user.keyboard('{ArrowDown}');

      expect(input.value).toBe('a');
      expect(screen.getAllByRole('option')).toHaveLength(2);
    });
  

    it('mode="both": inline overlay + autocomplete handles filtering', async () => {
      const items = ['apple', 'banana', 'cherry'];

      const { user } = await renderUpstream(() => (
        <Autocomplete.Root mode="both" items={items}>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByTestId<HTMLInputElement>('input');

      await user.click(input);
      await user.type(input, 'a');

      expect(screen.getAllByRole('option')).toHaveLength(2); // apple, banana

      await user.keyboard('{ArrowDown}');

      expect(input.value).toBe('apple');
      expect(screen.getAllByRole('option')).toHaveLength(2);
    });
  

    it('mode="both": hovering items should not change the inline overlay (preserve temporary value)', async () => {
      const items = ['alpha', 'alpine', 'beta'];

      const { user } = await renderUpstream(() => (
        <Autocomplete.Root mode="both" items={items}>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');
      await user.click(input);
      await user.type(input, 'al');

      await user.keyboard('{ArrowDown}');
      expect(input.value).toBe('alpha');

      await user.hover(screen.getByRole('option', { name: 'alpine' }));
      expect(input.value).toBe('alpha');
    });
  

    it('mode="inline": static items with inline overlay', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root mode="inline" openOnInputClick>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="apple">apple</Autocomplete.Item>
                  <Autocomplete.Item value="banana">banana</Autocomplete.Item>
                  <Autocomplete.Item value="cherry">cherry</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');

      await user.click(input);

      await waitFor(() => {
        expect(screen.getAllByRole('option')).toHaveLength(3);
      });

      await user.keyboard('{ArrowDown}');

      await waitFor(() => {
        expect(input.value).toBe('apple');
      });

      await user.type(input, 'b');

      expect(input.value).toBe('appleb');
      expect(screen.getAllByRole('option')).toHaveLength(3);
    });
  

    it('mode="none": static items without inline overlay', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root mode="none" openOnInputClick>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="apple">apple</Autocomplete.Item>
                  <Autocomplete.Item value="banana">banana</Autocomplete.Item>
                  <Autocomplete.Item value="cherry">cherry</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');

      await user.click(input);
      await user.keyboard('{ArrowDown}');

      expect(input.value).toBe('');
      expect(screen.getAllByRole('option')).toHaveLength(3);

      await user.type(input, 'x');
      await user.keyboard('{ArrowDown}');

      expect(input.value).toBe('x');
      expect(screen.getAllByRole('option')).toHaveLength(3);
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

  const { render: renderUpstream } = createRenderer();
  describe('keyboard interactions', () => {
    it('closes popup on Tab after selecting with Enter and typing again', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['alpha', 'alpine', 'beta']} autoHighlight>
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
          <button />
        </Autocomplete.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');

      await user.click(input);
      await user.type(input, 'al');

      const firstOption = await screen.findByRole('option', { name: 'alpha' });
      expect(firstOption).toHaveAttribute('data-highlighted');

      await user.keyboard('{Enter}');
      expect(input.value).toBe('alpha');

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).toBe(null);
      });

      await user.clear(input);
      await user.type(input, 'a');

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).not.toBe(null);
      });

      await user.tab();

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).toBe(null);
      });
    });
  });

  it('opens the list with the arrow keys but does not commit on item press when readOnly', async () => {
    const onValueChange = vi.fn();
    const { user } = await renderUpstream(() => (
      <Autocomplete.Root defaultValue="" readOnly onValueChange={onValueChange}>
        <Autocomplete.Input data-testid="input" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                <Autocomplete.Item value="alpha">alpha</Autocomplete.Item>
                <Autocomplete.Item value="beta">beta</Autocomplete.Item>
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ));

    const input = screen.getByTestId<HTMLInputElement>('input');
    await user.click(input);
    await user.keyboard('{ArrowDown}');

    expect(await screen.findByRole('listbox')).toHaveAttribute('aria-readonly', 'true');

    await user.click(await screen.findByRole('option', { name: 'beta' }));

    expect(onValueChange).not.toHaveBeenCalled();
    expect(input.value).toBe('');
  });

  it('does not fill the input with the highlighted item when readOnly', async () => {
    const { user } = await renderUpstream(() => (
      <Autocomplete.Root defaultValue="" readOnly mode="both">
        <Autocomplete.Input data-testid="input" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                <Autocomplete.Item value="alpha">alpha</Autocomplete.Item>
                <Autocomplete.Item value="beta">beta</Autocomplete.Item>
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ));

    const input = screen.getByTestId<HTMLInputElement>('input');
    // Focused without a pointer event so the highlight is reported as keyboard-driven.
    await act(async () => {
      input.focus();
    });

    await user.keyboard('{ArrowDown}');
    await user.keyboard('{ArrowDown}');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'alpha' })).toHaveAttribute('data-highlighted');
    });
    expect(input).toHaveValue('');
  });

  it('should pass autoComplete to the visible input', async () => {
    await renderUpstream(() => (
      <Autocomplete.Root name="search">
        <Autocomplete.Input autocomplete="on" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                <Autocomplete.Item value="alpha">alpha</Autocomplete.Item>
                <Autocomplete.Item value="beta">beta</Autocomplete.Item>
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ));

    const input = screen.getByRole('combobox');
    const hiddenInput = screen.getByRole('textbox', { hidden: true });

    expect(input).toHaveAttribute('name', 'search');
    expect(input).toHaveAttribute('autocomplete', 'on');
    expect(hiddenInput).not.toHaveAttribute('name');
    expect(hiddenInput).toHaveAttribute('id');
    expect(hiddenInput).not.toHaveAttribute('autocomplete');
  });

  it('does not expose data-placeholder on Trigger or InputGroup', async () => {
    const { user } = await renderUpstream(() => (
      <Autocomplete.Root items={['alpha', 'beta']} openOnInputClick>
        <Autocomplete.InputGroup data-testid="group">
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Trigger data-testid="trigger" />
        </Autocomplete.InputGroup>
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

    const group = screen.getByTestId('group');
    const input = screen.getByTestId('input');
    const trigger = screen.getByTestId('trigger');

    expect(group).not.toHaveAttribute('data-placeholder');
    expect(trigger).not.toHaveAttribute('data-placeholder');

    await user.type(input, 'al');

    expect(group).not.toHaveAttribute('data-placeholder');
    expect(trigger).not.toHaveAttribute('data-placeholder');
  });

  describe('prop: onItemHighlighted', () => {
    it('passes native mouse and pointer events for pointer highlights', async () => {
      const onItemHighlighted = vi.fn();
      await renderUpstream(() => (
        <Autocomplete.Root open onItemHighlighted={onItemHighlighted}>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="apple">Apple</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const option = screen.getByRole('option', { name: 'Apple' });
      const hoverEvent = new MouseEvent('mousemove', { bubbles: true });
      fireEvent(option, hoverEvent);
      await waitFor(() => {
        expect(onItemHighlighted).toHaveBeenLastCalledWith(
          'apple',
          expect.objectContaining({ reason: 'pointer', event: hoverEvent }),
        );
      });
      expect(onItemHighlighted.mock.lastCall?.[1].event).toBe(hoverEvent);

      const leaveEvent = new PointerEvent('pointerleave', {
        bubbles: true,
        pointerType: 'mouse',
      });
      fireEvent(option, leaveEvent);
      await waitFor(() => {
        expect(onItemHighlighted).toHaveBeenLastCalledWith(
          undefined,
          expect.objectContaining({ reason: 'pointer', event: leaveEvent }),
        );
      });
      expect(onItemHighlighted.mock.lastCall?.[1].event).toBe(leaveEvent);
    });
  });

  

  

  

  

  

  

  

  describe('prop: keepHighlight', () => {
    it('keeps the current highlight when the pointer leaves the list', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['apple', 'banana']} autoHighlight keepHighlight>
          <Autocomplete.Input data-testid="input" />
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

      const input = screen.getByRole<HTMLInputElement>('combobox');
      await user.click(input);
      await user.type(input, 'ap');

      const apple = await screen.findByRole('option', { name: 'apple' });
      await waitFor(() => expect(apple).toHaveAttribute('data-highlighted'));

      // Hovering puts the list into pointer modality, so leaving it runs the reset path.
      await user.hover(apple);

      const outside = document.createElement('div');
      document.body.appendChild(outside);
      fireEvent.pointerLeave(apple, { pointerType: 'mouse', relatedTarget: outside });

      await waitFor(() => expect(apple).toHaveAttribute('data-highlighted'));
      outside.remove();
    });
  

    it('clears the highlight when the pointer leaves the list without keepHighlight', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['apple', 'banana']} autoHighlight>
          <Autocomplete.Input data-testid="input" />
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

      const input = screen.getByRole<HTMLInputElement>('combobox');
      await user.click(input);
      await user.type(input, 'ap');

      const apple = await screen.findByRole('option', { name: 'apple' });
      await waitFor(() => expect(apple).toHaveAttribute('data-highlighted'));

      await user.hover(apple);

      const outside = document.createElement('div');
      document.body.appendChild(outside);
      fireEvent.pointerLeave(apple, { pointerType: 'mouse', relatedTarget: outside });

      await waitFor(() => expect(apple).not.toHaveAttribute('data-highlighted'));
      outside.remove();
    });
  

    it('continues keyboard navigation from the kept highlight after pointer leave', async () => {
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={['apple', 'banana', 'carrot']} autoHighlight keepHighlight>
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

      const input = screen.getByRole<HTMLInputElement>('combobox');
      await user.click(input);
      await user.type(input, 'a');

      const apple = await screen.findByRole('option', { name: 'apple' });
      await waitFor(() => expect(apple).toHaveAttribute('data-highlighted'));

      // Hovering puts the list into pointer modality, so leaving it runs the reset path.
      await user.hover(apple);

      const outside = document.createElement('div');
      document.body.appendChild(outside);
      fireEvent.pointerLeave(apple, { pointerType: 'mouse', relatedTarget: outside });

      await user.keyboard('{ArrowDown}');

      const banana = screen.getByRole('option', { name: 'banana' });
      await waitFor(() => expect(banana).toHaveAttribute('data-highlighted'));
      outside.remove();
    });
  
});

  

  

  

  

  

  

  

  

  describe('scroll reset on input value change', () => {
    it.skipIf(isJSDOM)('resets the list scroll position to the top when typing', async () => {
      const filteringItems = Array.from({ length: 50 }, (_, index) =>
        index < 25 ? `alpha-${index}` : `beta-${index - 25}`,
      );

      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={filteringItems} openOnInputClick>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List style={{ 'max-height': '100px', 'overflow-y': 'auto' }}>
                  {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);

      const list = screen.getByRole('listbox');
      list.scrollTop = 40;
      expect(list.scrollTop).toBeGreaterThan(0);

      // Remove the current first item while keeping enough matches for the list to scroll.
      await user.type(input, 'b');

      await waitFor(() => {
        expect(list.scrollTop).toBe(0);
      });
    });
  });

  describe('prop: filter', () => {
    it('mode="inline": does not call a custom filter', async () => {
      const filter = vi.fn(() => false);
      const { user } = await renderUpstream(() => (
        <Autocomplete.Root mode="inline" items={['apple', 'banana']} filter={filter}>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      await user.type(screen.getByRole('combobox'), 'a');

      expect(screen.getAllByRole('option')).toHaveLength(2);
      expect(filter).not.toHaveBeenCalled();
    });
  

    it.each(['list', 'both'] as const)(
      'mode="%s": uses a custom filter instead of the locale-aware default',
      async (mode) => {
        const items = ['Isparta', 'İzmir'];
        const filter = (item: string, query: string) => item[0] === query.toUpperCase();

        const { user } = await renderUpstream(() => (
          <Autocomplete.Root mode={mode} items={items} locale="tr" filter={filter}>
            <Autocomplete.Input />
            <Autocomplete.Portal>
              <Autocomplete.Positioner>
                <Autocomplete.Popup>
                  <Autocomplete.List>
                    {(item) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                  </Autocomplete.List>
                </Autocomplete.Popup>
              </Autocomplete.Positioner>
            </Autocomplete.Portal>
          </Autocomplete.Root>
        ));

        const input = screen.getByRole<HTMLInputElement>('combobox');
        await user.type(input, 'i');

        expect(screen.getByRole('option', { name: 'Isparta' })).not.toBe(null);
        expect(screen.queryByRole('option', { name: 'İzmir' })).toBe(null);
      },
    );
  

    it.each(['list', 'both'] as const)(
      'mode="%s": does not apply default filtering when filter is null',
      async (mode) => {
        interface Movie {
          id: string;
          title: string;
          year: number;
        }

        const asyncResults: Movie[] = [
          { id: '1', title: 'Pulp Fiction', year: 1994 },
          { id: '2', title: 'The Godfather', year: 1972 },
          { id: '3', title: 'The Dark Knight', year: 2008 },
        ];

        const { user } = await renderUpstream(() => (
          <Autocomplete.Root
            mode={mode}
            items={asyncResults}
            filter={null}
            itemToStringValue={(movie: Movie) => movie.title}
          >
            <Autocomplete.Input data-testid="input" />
            <Autocomplete.Portal>
              <Autocomplete.Positioner>
                <Autocomplete.Popup>
                  <Autocomplete.List>
                    {(movie: Movie) => (
                      <Autocomplete.Item value={movie}>{movie.title}</Autocomplete.Item>
                    )}
                  </Autocomplete.List>
                </Autocomplete.Popup>
              </Autocomplete.Positioner>
            </Autocomplete.Portal>
          </Autocomplete.Root>
        ));

        const input = screen.getByTestId<HTMLInputElement>('input');
        await user.type(input, '1994');

        await waitFor(() => {
          expect(screen.getAllByRole('option')).toHaveLength(3);
        });
        expect(screen.getByRole('option', { name: 'Pulp Fiction' })).not.toBe(null);
        expect(screen.getByRole('option', { name: 'The Godfather' })).not.toBe(null);
        expect(screen.getByRole('option', { name: 'The Dark Knight' })).not.toBe(null);
      },
    );
  
});

  

  

  describe('object item stringification', () => {
    it('filters and displays using label for {label} objects', async () => {
      const items = [{ label: 'United States' }, { label: 'Canada' }, { label: 'Australia' }];

      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={items}>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: { label: string }) => (
                    <Autocomplete.Item value={item}>{item.label}</Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);
      await user.type(input, 'can');

      // Should match the item by its label, not its value
      await waitFor(() => {
        expect(screen.getAllByRole('option')).toHaveLength(1);
      });
      await user.click(screen.getByRole('option', { name: 'Canada' }));

      expect(input).toHaveValue('Canada');
    });
  

    it('uses itemToStringValue when object lacks label', async () => {
      const items = [{ country: 'United States' }, { country: 'Canada' }, { country: 'Australia' }];

      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={items} itemToStringValue={(i) => i.country}>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: { country: string }) => (
                    <Autocomplete.Item value={item}>{item.country}</Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);
      await user.type(input, 'can');

      // Should match by the provided itemToStringValue mapping
      await waitFor(() => {
        expect(screen.getAllByRole('option')).toHaveLength(1);
      });
      await user.keyboard('{ArrowDown}');
      await user.keyboard('{Enter}');

      expect(input).toHaveValue('Canada');
    });
  

    it('filters and displays using value for {value} objects', async () => {
      const items = [{ value: 'United States' }, { value: 'Canada' }, { value: 'Australia' }];

      const { user } = await renderUpstream(() => (
        <Autocomplete.Root items={items}>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: { value: string }) => (
                    <Autocomplete.Item value={item}>{item.value}</Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ));

      const input = screen.getByTestId('input');
      await user.type(input, 'can');

      await waitFor(() => {
        expect(screen.getAllByRole('option')).toHaveLength(1);
      });
      await user.click(screen.getByRole('option', { name: 'Canada' }));

      expect(input).toHaveValue('Canada');
    });
  
});

  

  
});
