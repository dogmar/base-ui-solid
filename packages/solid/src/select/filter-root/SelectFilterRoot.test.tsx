import { captureRenderError, isJSDOM, createRenderer } from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush, For } from 'solid-js';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Select } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

const countries = [
  { value: 'au', label: 'Australia' },
  { value: 'fr', label: 'France' },
  { value: 'de', label: 'Germany' },
  { value: 'jp', label: 'Japan' },
];

function Test(
  props: {
    root?: Partial<Select.Root.Props<string, boolean>>;
    provider?: Partial<Select.FilterProvider.Props>;
  } = {},
) {
  return (
    <Select.FilterProvider {...props.provider}>
      <Select.Root items={countries} {...(props.root as Select.Root.Props<string, false>)}>
        <Select.Label>Country</Select.Label>
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup data-testid="popup">
              <Select.Input aria-label="Filter countries" />
              <Select.Clear aria-label="Clear filter" />
              <Select.Empty>No matches</Select.Empty>
              <Select.List data-testid="list">
                <For each={countries}>
                  {(country) => (
                    <Select.Item value={country.value}>
                      <Select.ItemText>{country.label}</Select.ItemText>
                    </Select.Item>
                  )}
                </For>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </Select.FilterProvider>
  );
}

function optionNames() {
  return screen.queryAllByRole('option').map((option) => option.textContent);
}

describe('<Select.FilterProvider><Select.Root/></Select.FilterProvider>', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describe('semantics', () => {
    it('renders a combobox trigger that opens a dialog with a searchbox and a listbox', async () => {
      render(() => <Test root={{ defaultOpen: true }} />);
      await flushMicrotasks();

      const trigger = screen.getByTestId('trigger');
      const popup = screen.getByTestId('popup');
      const input = screen.getByRole('searchbox', { name: 'Filter countries' });
      const list = screen.getByRole('listbox', { name: 'Country' });

      expect(trigger).toHaveAttribute('role', 'combobox');
      expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(trigger).toHaveAttribute('aria-controls', popup.id);
      expect(popup).toHaveAttribute('role', 'dialog');
      expect(popup).toHaveAttribute('aria-labelledby', screen.getByText('Country').id);
      expect(popup).not.toHaveAttribute('aria-activedescendant');
      expect(input).toHaveAttribute('aria-controls', list.id);
      expect(screen.getAllByRole('combobox')).toEqual([trigger]);
      expect(screen.getAllByRole('option')).toHaveLength(4);
      screen.getAllByRole('option').forEach((option) => {
        expect(option).toHaveAttribute('tabindex', '-1');
        expect(option.id).not.toBe('');
      });
    });

    it('leaves a plain select untouched', async () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.List>
                  <Select.Item value="a">a</Select.Item>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('trigger')).toHaveAttribute('aria-haspopup', 'listbox');
      expect(screen.getByRole('listbox')).not.toBe(null);
      expect(screen.queryByRole('dialog')).toBe(null);
    });

    it('leaves a plain select nested inside the popup unfiltered', async () => {
      await renderUpstream(() => (
        <Select.FilterProvider>
          <Select.Root defaultOpen>
            <Select.Trigger>Country</Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter countries" />
                  <Select.Root defaultOpen>
                    <Select.Trigger data-testid="nested-trigger">Sort</Select.Trigger>
                    <Select.Portal>
                      <Select.Positioner>
                        <Select.Popup data-testid="nested-popup">
                          <Select.List>
                            <Select.Item value="name">Name</Select.Item>
                          </Select.List>
                        </Select.Popup>
                      </Select.Positioner>
                    </Select.Portal>
                  </Select.Root>
                  <Select.List>
                    <Select.Item value="fr">France</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ));
      expect(screen.getByRole('option', { name: 'France' })).not.toBe(null);

      fireEvent.input(screen.getByRole('searchbox', { name: 'Filter countries' }), {
        target: { value: 'zz' },
      });
      expect(screen.queryByRole('option', { name: 'France' })).toBe(null);
      expect(screen.getByRole('option', { name: 'Name' })).not.toBe(null);
      expect(screen.getByTestId('nested-popup')).not.toHaveAttribute('role', 'dialog');
      expect(screen.getByTestId('nested-trigger')).toHaveAttribute('role', 'combobox');
    });
  });

  describe('filtering', () => {
    it('filters the options and shows the empty state', async () => {
      const user = userEvent.setup();
      render(() => <Test root={{ defaultOpen: true }} />);
      await flushMicrotasks();
      const input = screen.getByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });

      await user.keyboard('an');
      await flushMicrotasks();
      await waitFor(() => {
        expect(optionNames()).toEqual(['France', 'Germany', 'Japan']);
      });
      expect(screen.queryByText('No matches')).toBe(null);

      await user.keyboard('x');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryAllByRole('option')).toHaveLength(0);
      });
      expect(await screen.findByText('No matches')).not.toBe(null);

      input.blur();
      fireEvent.click(screen.getByLabelText('Clear filter'));
      await flushMicrotasks();
      expect(input).toHaveValue('');
      await waitFor(() => {
        expect(screen.getAllByRole('option')).toHaveLength(4);
      });
      expect(input).toHaveFocus();
    });

    it('hides a group whose options are all filtered out', async () => {
      const user = userEvent.setup();
      render(() => (
        <Select.FilterProvider>
          <Select.Root defaultOpen>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter" />
                  <Select.List>
                    <Select.Group data-testid="europe">
                      <Select.GroupLabel>Europe</Select.GroupLabel>
                      <Select.Item value="fr">France</Select.Item>
                    </Select.Group>
                    <Select.Group data-testid="asia">
                      <Select.GroupLabel>Asia</Select.GroupLabel>
                      <Select.Item value="jp">Japan</Select.Item>
                    </Select.Group>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('europe')).not.toHaveAttribute('hidden');
      await user.type(screen.getByRole('searchbox', { name: 'Filter' }), 'jap');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('europe')).toHaveAttribute('hidden');
      });
      expect(screen.getByTestId('asia')).not.toHaveAttribute('hidden');
    });

    it('uses a custom filter function', async () => {
      const user = userEvent.setup();
      render(() => (
        <Test
          root={{ defaultOpen: true }}
          provider={{ filter: (text, query) => text.toLowerCase().startsWith(query.toLowerCase()) }}
        />
      ));
      await flushMicrotasks();

      await user.type(screen.getByRole('searchbox', { name: 'Filter countries' }), 'a');
      await flushMicrotasks();
      await waitFor(() => {
        expect(optionNames()).toEqual(['Australia']);
      });
    });

    it('matches items on their label', async () => {
      const { user } = await renderUpstream(() => (
        <Select.FilterProvider>
          <Select.Root defaultOpen>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter" />
                  <Select.List>
                    <Select.Item value="de" label="Deutschland">
                      Germany
                    </Select.Item>
                    <Select.Item value="fr">France</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ));

      const input = screen.getByRole('searchbox', { name: 'Filter' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('deut');
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Germany',
      ]);
    });
  });

  describe('value retention', () => {
    it('keeps the selected label while the selected option is filtered out', async () => {
      const user = userEvent.setup();
      render(() => <Test root={{ defaultOpen: true, defaultValue: 'fr' }} />);
      await flushMicrotasks();

      expect(screen.getByTestId('value')).toHaveTextContent('France');
      await user.type(screen.getByRole('searchbox', { name: 'Filter countries' }), 'jap');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByRole('option', { name: 'France' })).toBe(null);
      });
      expect(screen.getByTestId('value')).toHaveTextContent('France');
    });
  });

  describe('keyboard', () => {
    it('highlights the first visible option when opened with the keyboard', async () => {
      const user = userEvent.setup();
      render(() => <Test />);
      const trigger = screen.getByTestId('trigger');
      trigger.focus();
      await user.keyboard('[Enter]');
      await flushMicrotasks();

      const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Australia' }).id,
        );
      });
      expect(screen.getByRole('option', { name: 'Australia' })).toHaveAttribute('data-highlighted');
      // The input keeps real focus, so even the highlighted option stays out of the tab order.
      expect(screen.getByRole('option', { name: 'Australia' })).toHaveAttribute('tabindex', '-1');
    });

    it('highlights the selected option when opened with the keyboard', async () => {
      const user = userEvent.setup();
      render(() => <Test root={{ defaultValue: 'de' }} />);
      screen.getByTestId('trigger').focus();
      await user.keyboard('[ArrowDown]');
      await flushMicrotasks();

      const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Germany' }).id,
        );
      });

      await user.keyboard('[ArrowDown]');
      await flushMicrotasks();
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('option', { name: 'Japan' }).id,
      );
    });

    it('navigates from the first visible option after typing when a value is selected', async () => {
      const user = userEvent.setup();
      render(() => <Test root={{ defaultValue: 'jp' }} />);
      await user.click(screen.getByTestId('trigger'));
      await flushMicrotasks();

      const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('an');
      await flushMicrotasks();
      await waitFor(() => {
        expect(optionNames()).toEqual(['France', 'Germany', 'Japan']);
      });

      await user.keyboard('[ArrowDown]');
      await flushMicrotasks();
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('option', { name: 'France' }).id,
      );
    });

    it('selects the highlighted option with Enter, closes, and returns focus to the trigger', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <Test root={{ onValueChange }} />);
      const trigger = screen.getByTestId('trigger');
      trigger.focus();
      await user.keyboard('[Enter]');
      await flushMicrotasks();

      const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('ger');
      await flushMicrotasks();
      await waitFor(() => {
        expect(optionNames()).toEqual(['Germany']);
      });
      await user.keyboard('[ArrowDown]');
      await flushMicrotasks();
      await user.keyboard('[Enter]');
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0][0]).toBe('de');
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null);
      });
      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
      expect(screen.getByTestId('value')).toHaveTextContent('Germany');
    });

    it('closes on Escape and returns focus to the trigger', async () => {
      const user = userEvent.setup();
      render(() => <Test />);
      const trigger = screen.getByTestId('trigger');
      await user.click(trigger);
      await flushMicrotasks();
      const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });

      await user.keyboard('[Escape]');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null);
      });
      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });

    it.skipIf(isJSDOM)('scrolls the selected option into view on open', async () => {
      const manyCountries = Array.from({ length: 60 }, (_, index) => ({
        value: `c${index}`,
        label: `Country ${index}`,
      }));
      const { user } = await renderUpstream(() => (
        <Select.FilterProvider>
          <Select.Root items={manyCountries} defaultValue="c50">
            <Select.Trigger data-testid="trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter countries" />
                  <Select.List
                    data-testid="list"
                    style={{ 'max-height': '100px', overflow: 'auto' }}
                  >
                    {manyCountries.map((country) => (
                      <Select.Item value={country.value} style={{ height: '20px' }}>
                        <Select.ItemText>{country.label}</Select.ItemText>
                      </Select.Item>
                    ))}
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ));
      await user.click(screen.getByTestId('trigger'));

      const selected = await screen.findByRole('option', { name: 'Country 50' });
      const list = screen.getByTestId('list');
      await waitFor(() => {
        expect(list.scrollTop).toBeGreaterThan(0);
      });
      const listRect = list.getBoundingClientRect();
      const selectedRect = selected.getBoundingClientRect();
      expect(selectedRect.top).toBeGreaterThanOrEqual(listRect.top);
      expect(selectedRect.bottom).toBeLessThanOrEqual(listRect.bottom);
    });
  });

  describe('prop: autoHighlight', () => {
    it('highlights the first match after typing', async () => {
      const user = userEvent.setup();
      render(() => <Test root={{ defaultOpen: true }} provider={{ autoHighlight: true }} />);
      await flushMicrotasks();
      const input = screen.getByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });

      await user.keyboard('an');
      await flushMicrotasks();
      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'France' }).id,
        );
      });
    });
  });

  describe('multiple selection', () => {
    it('clears the query after an item press and reports it as an item press', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <Test root={{ defaultOpen: true, multiple: true }} provider={{ onValueChange }} />
      ));
      await flushMicrotasks();
      const input = screen.getByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('jap');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getAllByRole('option')).toHaveLength(1);
      });
      await user.click(screen.getByRole('option', { name: 'Japan' }));
      await flushMicrotasks();

      expect(input).toHaveValue('');
      await waitFor(() => {
        expect(screen.getAllByRole('option')).toHaveLength(4);
      });
      expect(input).toHaveFocus();
      const lastCall = onValueChange.mock.calls[onValueChange.mock.calls.length - 1];
      expect(lastCall[0]).toBe('');
      expect(lastCall[1].reason).toBe('input-clear');
      expect(lastCall[1].isItemPress).toBe(true);
      expect(screen.getByRole('option', { name: 'Japan' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    it('keeps a toggled null item highlighted after the query clears', async () => {
      const { user } = await renderUpstream(() => (
        <Select.FilterProvider>
          <Select.Root defaultOpen multiple>
            <Select.Trigger />
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter items" />
                  <Select.List>
                    <Select.Item value="a">Alpha</Select.Item>
                    <Select.Item value={null}>Nothing</Select.Item>
                    <Select.Item value="b">Beta</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ));
      const input = screen.getByRole('searchbox', { name: 'Filter items' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });

      await user.keyboard('Nothing');
      await user.keyboard('[ArrowDown][Enter]');
      expect(input).toHaveValue('');
      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Nothing' }).id,
        );
      });
    });
  });

  describe('query lifecycle', () => {
    it('clears the query when the popup closes', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <Test provider={{ onValueChange }} />);
      const trigger = screen.getByTestId('trigger');
      await user.click(trigger);
      await flushMicrotasks();
      const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('fra');
      await flushMicrotasks();

      await user.keyboard('[Escape]');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null);
      });
      await waitFor(() => {
        expect(onValueChange).toHaveBeenLastCalledWith(
          '',
          expect.objectContaining({ reason: 'popup-close' }),
        );
      });

      await user.click(trigger);
      await flushMicrotasks();
      const reopenedInput = await screen.findByRole('searchbox', { name: 'Filter countries' });
      expect(reopenedInput).toHaveValue('');
      await waitFor(() => {
        expect(screen.getAllByRole('option')).toHaveLength(4);
      });
    });
  });

  describe('parts outside a filterable select', () => {
    it.each([
      { name: 'Input', part: () => <Select.Input /> },
      { name: 'Clear', part: () => <Select.Clear /> },
      { name: 'Empty', part: () => <Select.Empty /> },
    ])('throws for Select.$name in a plain select', async ({ name, part }) => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(await captureRenderError(() => <Select.Root>{part()}</Select.Root>)).toThrow(
        `Base UI: <Select.${name}> must be placed in a select wrapped in <Select.FilterProvider>.`,
      );
      errorSpy.mockRestore();
    });
  });

  it('resolves a function className on the list alongside scroll arrows', async () => {
    await renderUpstream(() => (
      <Select.FilterProvider>
        <Select.Root defaultOpen>
          <Select.Trigger />
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.ScrollUpArrow />
                <Select.Input aria-label="Filter" />
                <Select.List className={() => 'list-class'}>
                  <Select.Item value="a">a</Select.Item>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Select.FilterProvider>
    ));

    const list = screen.getByRole('listbox');
    await waitFor(() => {
      expect(list.classList.length).toBe(2);
    });
    expect(list).toHaveClass('list-class');
  });

  describe('forms', () => {
    it('serializes the value through itemToStringValue while the selected option is filtered out', async () => {
      const items = [
        { country: 'Canada', code: 'CA' },
        { country: 'Australia', code: 'AU' },
      ];
      const { user } = await renderUpstream(() => (
        <Select.FilterProvider>
          <Select.Root
            name="country"
            defaultOpen
            defaultValue={items[0]}
            itemToStringLabel={(item) => item.country}
            itemToStringValue={(item) => item.code}
          >
            <Select.Trigger>
              <Select.Value data-testid="value" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter" />
                  <Select.List>
                    {items.map((item) => (
                      <Select.Item value={item}>{item.country}</Select.Item>
                    ))}
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ));

      const hiddenInput = screen.getByRole('textbox', { hidden: true });
      expect(hiddenInput).toHaveValue('CA');

      const input = screen.getByRole('searchbox', { name: 'Filter' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('aus');
      expect(screen.queryByRole('option', { name: 'Canada' })).toBe(null);
      expect(hiddenInput).toHaveValue('CA');
      expect(screen.getByTestId('value')).toHaveTextContent('Canada');

      await user.click(screen.getByRole('option', { name: 'Australia' }));
      await waitFor(() => {
        expect(hiddenInput).toHaveValue('AU');
      });
    });
  });
});
