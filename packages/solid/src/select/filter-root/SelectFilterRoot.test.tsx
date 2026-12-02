import {
  renderWithProps,
  act,
  filterablePopupConformanceTests,
  resetBrowserPointer,
  captureRenderError,
  isJSDOM,
  createRenderer,
} from '#test-utils';

import { createSignal, flush, For } from 'solid-js';

import { onTestFinished, beforeEach, describe, expect, it, vi } from 'vitest';

import { Field } from '@base-ui/solid/field';

import { Dialog } from '@base-ui/solid/dialog';

import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';

import userEvent from '@testing-library/user-event';

import { REASONS } from '../../internals/reasons';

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

      const input = screen.getByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => expect(input).toHaveFocus());
      await user.keyboard('an');
      expect(screen.queryAllByRole('option')).toHaveLength(0);
      await user.keyboard('[Backspace][Backspace]ja');
      expect(optionNames()).toEqual(['Japan']);
      await user.clear(input);
      await user.type(input, 'a');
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
      const onValueChange = vi.fn();
      render(() => <Test root={{ defaultOpen: true, defaultValue: 'fr', onValueChange }} />);
      await flushMicrotasks();

      expect(screen.getByTestId('value')).toHaveTextContent('France');
      const input = screen.getByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => expect(input).toHaveFocus());
      await user.keyboard('jap');
      await flushMicrotasks();
      expect(screen.queryByRole('option', { name: 'France' })).toBe(null);
      expect(screen.getByTestId('value')).toHaveTextContent('France');
      expect(onValueChange).not.toHaveBeenCalled();
      await user.clear(input);
      expect(screen.getByRole('option', { name: 'France' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(onValueChange).not.toHaveBeenCalled();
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

describe('upstream coverage additions', () => {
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
      positioner?: Partial<Select.Positioner.Props>;
      items?: typeof countries;
    } = {},
  ) {
    const items = () => props.items ?? countries;
    return (
      <Select.FilterProvider {...props.provider}>
        <Select.Root items={items()} {...props.root}>
          <Select.Label>Country</Select.Label>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner {...props.positioner}>
              <Select.Popup data-testid="popup">
                <Select.Input aria-label="Filter countries" />
                <Select.Clear aria-label="Clear filter" />
                <Select.Empty>No matches</Select.Empty>
                <Select.List data-testid="list">
                  {items().map((country) => (
                    <Select.Item value={country.value}>
                      <Select.ItemText>{country.label}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Select.FilterProvider>
    );
  }

  describe('<Select.FilterProvider><Select.Root/></Select.FilterProvider>', () => {
    beforeEach(resetBrowserPointer);
    beforeEach(() => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = true;
    });

    const { render } = createRenderer();

    filterablePopupConformanceTests({
      render,
      itemRole: 'option',
      createComponent: (props) => (
        <Select.FilterProvider {...props.providerProps}>
          <Select.Root {...props.rootProps}>
            <Select.Label>Letter</Select.Label>
            <Select.Trigger data-testid="trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal container={props.portalContainer}>
              <Select.Positioner>
                <Select.Popup {...props.popupProps} render={props.popupProps?.render ?? 'div'}>
                  <Select.Input aria-label="Filter" onFocus={props.onInputFocus} />
                  <Select.List {...props.listProps} render={props.listProps?.render ?? 'div'}>
                    <Select.Item value="alpha" onClick={props.onAlphaClick}>
                      Alpha
                    </Select.Item>
                    <Select.Item value="beta">Beta</Select.Item>
                    <Select.Item value="gamma">Gamma</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ),
    });

    it('does not restore a toggled highlight once a controlled query that ignored the clear empties', async () => {
      const { user, setProps } = await renderWithProps(render, Test, {
        root: { defaultOpen: true, multiple: true },
        provider: { value: 'a', onValueChange: () => {} },
      });
      const input = screen.getByRole('searchbox', { name: 'Filter countries' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('[ArrowDown][Enter]');
      expect(screen.getByRole('option', { name: 'Australia' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await user.keyboard('[ArrowDown]');
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('option', { name: 'France' }).id,
      );

      await setProps({
        root: { defaultOpen: true, multiple: true },
        provider: { value: '', onValueChange: () => {} },
      });
      await act(() => Promise.resolve());

      expect(input).not.toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('option', { name: 'Australia' }).id,
      );
    });

    describe('semantics', () => {
      it('names the trigger with its label only', async () => {
        await render(() => <Test root={{ defaultValue: 'jp' }} />);
        expect(screen.getByRole('combobox', { name: 'Country' })).toBe(
          screen.getByTestId('trigger'),
        );
      });

      it('keeps an explicit trigger label', async () => {
        await render(() => (
          <Select.FilterProvider>
            <Select.Root defaultValue="jp" items={countries}>
              <Select.Trigger data-testid="trigger" aria-label="Destination">
                <Select.Value />
              </Select.Trigger>
            </Select.Root>
          </Select.FilterProvider>
        ));

        expect(screen.getByTestId('trigger')).toHaveAccessibleName('Destination');
      });

      it('marks the trigger, not the listbox, as required', async () => {
        await render(() => <Test root={{ defaultOpen: true, required: true }} />);
        expect(screen.getByTestId('trigger')).toHaveAttribute('aria-required', 'true');
        expect(screen.getByRole('listbox')).not.toHaveAttribute('aria-required');
      });

      it('marks the list multiselectable in multiple mode', async () => {
        await render(() => <Test root={{ defaultOpen: true, multiple: true }} />);
        expect(screen.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');
        expect(screen.getByTestId('popup')).not.toHaveAttribute('aria-multiselectable');
      });

      // Alignment needs layout, and room around the trigger.
      it.skipIf(isJSDOM)('ignores alignItemWithTrigger', async () => {
        await render(() => (
          <div style={{ 'padding-top': '100px' }}>
            <Test
              root={{ defaultOpen: true, defaultValue: 'fr' }}
              positioner={{ alignItemWithTrigger: true }}
            />
          </div>
        ));
        await waitFor(() => {
          expect(screen.getByTestId('popup')).toHaveAttribute('data-side', 'bottom');
        });
      });
    });

    describe('value retention', () => {
      it('keeps every selected value while selected options are filtered out in multiple mode', async () => {
        const onValueChange = vi.fn();
        const { user } = await render(() => (
          <Test
            root={{
              defaultOpen: true,
              multiple: true,
              defaultValue: ['au', 'fr'],
              onValueChange,
            }}
          />
        ));
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.keyboard('jap');
        expect(screen.getAllByRole('option')).toHaveLength(1);
        expect(onValueChange).not.toHaveBeenCalled();

        await user.click(screen.getByRole('option', { name: 'Japan' }));
        expect(onValueChange).toHaveBeenCalledTimes(1);
        expect(onValueChange.mock.calls[0][0]).toEqual(['au', 'fr', 'jp']);
        expect(screen.getByRole('dialog')).not.toBe(null);
        expect(input).toHaveFocus();
      });
    });

    describe('closing', () => {
      it('closes only the select when Escape is pressed in the input inside a dialog', async () => {
        const { user } = await render(() => (
          <Dialog.Root defaultOpen>
            <Dialog.Portal>
              <Dialog.Popup data-testid="dialog">
                <Test />
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ));
        await user.click(screen.getByTestId('trigger'));
        const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        await user.keyboard('ja');

        await user.keyboard('[Escape]');

        await waitFor(() => {
          expect(screen.queryByRole('searchbox', { name: 'Filter countries' })).toBe(null);
        });
        expect(screen.getByTestId('dialog')).toBeInTheDocument();
        expect(screen.getByTestId('trigger')).toHaveFocus();
      });

      it.skipIf(isJSDOM)(
        'opens at the selected option when reopened during the exit animation',
        async () => {
          globalThis.BASE_UI_ANIMATIONS_DISABLED = false;
          const style = document.createElement('style');
          style.textContent =
            '@keyframes select-filter-exit{to{opacity:0}}[role="dialog"][data-ending-style]{animation:select-filter-exit 10s linear}';
          document.head.appendChild(style);
          onTestFinished(() => style.remove());

          const { user } = await render(() => <Test root={{ defaultValue: 'de' }} />);
          const trigger = screen.getByTestId('trigger');
          await user.click(trigger);
          const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
          await waitFor(() => {
            expect(input).toHaveFocus();
          });
          await user.keyboard('ja');

          await user.keyboard('[Escape]');
          await waitFor(() => {
            expect(screen.getByRole('dialog')).toHaveAttribute('data-ending-style');
          });
          await user.click(trigger);

          await waitFor(() => {
            expect(screen.getByRole('dialog')).toHaveAttribute('data-open');
          });
          expect(input).toHaveValue('');
          await waitFor(() => {
            expect(screen.getByRole('option', { name: 'Germany' })).toHaveAttribute(
              'data-highlighted',
            );
          });
        },
      );

      it.skipIf(isJSDOM)(
        'does not highlight the selected option during the exit after the query was cleared',
        async () => {
          globalThis.BASE_UI_ANIMATIONS_DISABLED = false;
          const style = document.createElement('style');
          style.textContent =
            '[role="dialog"]{transition:opacity 200ms}[role="dialog"][data-ending-style]{opacity:0}';
          document.head.appendChild(style);
          onTestFinished(() => style.remove());

          const { user } = await render(() => <Test root={{ defaultValue: 'de' }} />);
          await user.click(screen.getByTestId('trigger'));
          const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
          await waitFor(() => {
            expect(input).toHaveFocus();
          });
          await user.keyboard('a[Backspace]');
          expect(input).toHaveValue('');
          expect(screen.getByRole('option', { name: 'Germany' })).not.toHaveAttribute(
            'data-highlighted',
          );

          const highlightedWhileClosing: string[] = [];
          const observer = new MutationObserver(() => {
            const option = document.querySelector('[role="option"][data-highlighted]');
            if (option) {
              highlightedWhileClosing.push(option.textContent ?? '');
            }
          });
          observer.observe(document.body, { subtree: true, attributes: true, childList: true });
          onTestFinished(() => observer.disconnect());

          await user.keyboard('[Escape]');
          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
          expect(highlightedWhileClosing).toEqual([]);
        },
      );
    });

    describe('multiple selection', () => {
      async function selectJapanWhileFiltering(provider?: Partial<Select.FilterProvider.Props>) {
        const { user } = await render(() => (
          <Test root={{ defaultOpen: true, multiple: true }} provider={provider} />
        ));
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        await user.keyboard('jap');
        expect(screen.getAllByRole('option')).toHaveLength(1);
        await user.click(screen.getByRole('option', { name: 'Japan' }));
        return input;
      }

      it('keeps the query when the item press clear is canceled', async () => {
        const input = await selectJapanWhileFiltering({
          onValueChange(value, eventDetails) {
            if (eventDetails.isItemPress) {
              eventDetails.cancel();
            }
          },
        });

        expect(input).toHaveValue('jap');
        expect(screen.getAllByRole('option')).toHaveLength(1);
        expect(screen.getByRole('option', { name: 'Japan' })).toHaveAttribute(
          'aria-selected',
          'true',
        );
      });

      it('highlights an option deselected from the middle of the value once the query clears', async () => {
        const { user } = await render(() => (
          <Test root={{ defaultOpen: true, multiple: true, defaultValue: ['au', 'fr', 'jp'] }} />
        ));
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.keyboard('fra[ArrowDown][Enter]');

        expect(input).toHaveValue('');
        const france = screen.getByRole('option', { name: 'France' });
        expect(france).toHaveAttribute('aria-selected', 'false');
        await waitFor(() => {
          expect(input).toHaveAttribute('aria-activedescendant', france.id);
        });
      });

      it('keeps a whitespace-only query when an option is pressed', async () => {
        const { user } = await render(() => (
          <Test root={{ defaultOpen: true, multiple: true }} provider={{ defaultValue: ' ' }} />
        ));
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        expect(input).toHaveValue(' ');

        await user.click(screen.getByRole('option', { name: 'France' }));

        expect(screen.getByRole('option', { name: 'France' })).toHaveAttribute(
          'aria-selected',
          'true',
        );
        expect(input).toHaveValue(' ');
      });

      it('keeps the toggled item highlighted after the query clears', async () => {
        const { user } = await render(() => <Test root={{ defaultOpen: true, multiple: true }} />);
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.keyboard('ger');
        await user.keyboard('[ArrowDown]');
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Germany' }).id,
        );

        await user.keyboard('[Enter]');
        expect(input).toHaveValue('');
        expect(screen.getAllByRole('option')).toHaveLength(4);
        await waitFor(() => {
          expect(input).toHaveAttribute(
            'aria-activedescendant',
            screen.getByRole('option', { name: 'Germany' }).id,
          );
        });
      });

      it('does not restore the toggled item when the query clears again', async () => {
        const { user } = await render(() => <Test root={{ defaultOpen: true, multiple: true }} />);
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.keyboard('ger');
        await user.keyboard('[ArrowDown][Enter]');
        await waitFor(() => {
          expect(input).toHaveAttribute(
            'aria-activedescendant',
            screen.getByRole('option', { name: 'Germany' }).id,
          );
        });

        await user.keyboard('x');
        expect(input).not.toHaveAttribute('aria-activedescendant');
        await user.keyboard('[Backspace]');
        await act(async () => {
          await Promise.resolve();
        });
        expect(input).toHaveValue('');
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });

      it('keeps a deselected item highlighted after the query clears', async () => {
        const { user } = await render(() => (
          <Test root={{ defaultOpen: true, multiple: true, defaultValue: ['de'] }} />
        ));
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.keyboard('ger');
        await user.keyboard('[ArrowDown][Enter]');
        expect(input).toHaveValue('');
        expect(screen.getByRole('option', { name: 'Germany' })).toHaveAttribute(
          'aria-selected',
          'false',
        );
        await waitFor(() => {
          expect(input).toHaveAttribute(
            'aria-activedescendant',
            screen.getByRole('option', { name: 'Germany' }).id,
          );
        });
      });
    });

    describe('keyboard', () => {
      it.each([
        { key: 'ArrowDown', position: 'first', name: 'Australia' },
        { key: 'ArrowUp', position: 'last', name: 'Japan' },
      ])('highlights the $position option when $key opens the popup', async ({ key, name }) => {
        const { user } = await render(() => <Test />);
        await act(async () => screen.getByTestId('trigger').focus());
        await user.keyboard(`[${key}]`);

        const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name }).id,
        );
      });

      it('highlights the selected option when opened with a pointer', async () => {
        const { user } = await render(() => <Test root={{ defaultValue: 'de' }} />);
        await user.click(screen.getByTestId('trigger'));

        const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        await waitFor(() => {
          expect(screen.getByRole('option', { name: 'Germany' })).toHaveAttribute(
            'data-highlighted',
          );
        });
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Germany' }).id,
        );
      });

      it('returns to the input from the first option on ArrowUp', async () => {
        const { user } = await render(() => <Test />);
        await act(async () => screen.getByTestId('trigger').focus());
        await user.keyboard('[Enter]');

        const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        await user.keyboard('[ArrowDown]');
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'France' }).id,
        );
        expect(input).not.toHaveAttribute('data-highlighted');
        await user.keyboard('[ArrowUp][ArrowUp]');
        expect(input).not.toHaveAttribute('aria-activedescendant');
        expect(input).toHaveFocus();
        expect(input).toHaveAttribute('data-highlighted');
      });
    });

    describe('prop: autoHighlight', () => {
      it('highlights the first match after typing and keeps the input out of the loop', async () => {
        const { user } = await render(() => (
          <Test root={{ defaultOpen: true }} provider={{ autoHighlight: true }} />
        ));
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        expect(input).not.toHaveAttribute('aria-activedescendant');

        await user.keyboard('an');
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'France' }).id,
        );

        // With `allowEscape` off, ArrowUp from the first match stays on an option.
        await user.keyboard('[ArrowUp]');
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Japan' }).id,
        );
      });

      it('reports the highlighted value and index with the reason for each change', async () => {
        const onItemHighlighted = vi.fn();
        const { user } = await render(() => <Test root={{ onItemHighlighted }} />);
        const reports = () =>
          onItemHighlighted.mock.calls.map(([value, details]) => [
            value,
            details.reason,
            details.index,
          ]);
        await act(async () => screen.getByTestId('trigger').focus());
        await user.keyboard('[ArrowDown]');
        const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveAttribute('aria-activedescendant');
        });
        await user.keyboard('[ArrowDown]');
        const japan = screen.getByRole('option', { name: 'Japan' });
        await user.hover(japan);
        await waitFor(() => {
          expect(japan).toHaveAttribute('data-highlighted');
        });
        await user.unhover(japan);
        await waitFor(() => {
          expect(japan).not.toHaveAttribute('data-highlighted');
        });
        // Typing leaves only Japan, at index 0.
        await user.keyboard('jap[ArrowDown]');
        await user.keyboard('[Escape]');
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null);
        });

        expect(reports()).toEqual([
          ['au', REASONS.none, 0],
          ['fr', REASONS.keyboard, 1],
          ['jp', REASONS.pointer, 3],
          [undefined, REASONS.pointer, -1],
          ['jp', REASONS.keyboard, 0],
          [undefined, REASONS.none, -1],
        ]);
      });

      it('reports only the selected option on a keyboard reopen after typing', async () => {
        const onItemHighlighted = vi.fn();
        const { user } = await render(() => (
          <Test root={{ defaultValue: 'jp', onItemHighlighted }} />
        ));
        const trigger = screen.getByTestId('trigger');
        await user.click(trigger);
        const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        await user.keyboard('a');
        await user.keyboard('[Escape]');
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null);
        });
        await act(async () => trigger.focus());
        onItemHighlighted.mockClear();

        await user.keyboard('[ArrowDown]');

        const reopenedInput = await screen.findByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(reopenedInput).toHaveAttribute(
            'aria-activedescendant',
            screen.getByRole('option', { name: 'Japan' }).id,
          );
        });
        expect(onItemHighlighted.mock.calls.map(([value]) => value)).toEqual(['jp']);
      });

      it('reports the first match once the filtered options settle', async () => {
        const onItemHighlighted = vi.fn();
        const { user } = await render(() => (
          <Test
            root={{ defaultOpen: true, onItemHighlighted }}
            provider={{ autoHighlight: true }}
          />
        ));
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        // Germany moves into index 0 as the options before it unmount.
        await user.keyboard('g');
        expect(onItemHighlighted.mock.calls.map(([value]) => value)).toEqual(['de']);
      });

      it('reports the option that filtering moves into the highlighted index', async () => {
        const onItemHighlighted = vi.fn();
        const { user } = await render(() => (
          <Test
            root={{ defaultOpen: true, onItemHighlighted }}
            provider={{ autoHighlight: true }}
          />
        ));
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.keyboard('a');
        expect(onItemHighlighted.mock.calls.map(([value]) => value)).toEqual(['au']);

        // "an" filters out Australia, so France takes index 0.
        await user.keyboard('n');
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'France' }).id,
        );
        expect(onItemHighlighted.mock.calls.map(([value]) => value)).toEqual(['au', 'fr']);
        expect(onItemHighlighted.mock.calls[1][1].index).toBe(0);
      });

      it("always highlights the first visible option with 'always'", async () => {
        const { user } = await render(() => (
          <Test root={{ defaultOpen: true }} provider={{ autoHighlight: 'always' }} />
        ));
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveAttribute(
            'aria-activedescendant',
            screen.getByRole('option', { name: 'Australia' }).id,
          );
        });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.keyboard('ger');
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Germany' }).id,
        );

        await user.keyboard('[Backspace][Backspace][Backspace]');
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Australia' }).id,
        );
      });
    });

    describe('prop: readOnly and disabled', () => {
      it('does not commit a highlighted option with Enter while read-only', async () => {
        const onValueChange = vi.fn();
        const { user } = await render(() => <Test root={{ readOnly: true, onValueChange }} />);
        await act(async () => screen.getByTestId('trigger').focus());
        await user.keyboard('[Enter]');
        const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Australia' }).id,
        );

        await user.keyboard('[Enter]');
        expect(onValueChange).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).not.toBe(null);
        expect(screen.getByRole('listbox')).toHaveAttribute('aria-readonly', 'true');
      });

      it('disables the filter controls when the root is disabled', async () => {
        await render(() => (
          <Test root={{ defaultOpen: true, disabled: true }} provider={{ defaultValue: 'a' }} />
        ));
        expect(screen.getByRole('searchbox', { name: 'Filter countries' })).toBeDisabled();
        expect(screen.getByLabelText('Clear filter')).toBeDisabled();
      });
    });

    describe('focus', () => {
      it.each([
        { name: 'modal', modal: true },
        { name: 'non-modal', modal: false },
      ])('closes and moves focus past the popup on Tab from a $name select', async ({ modal }) => {
        const { user } = await render(() => (
          <div>
            <Test root={{ modal }} provider={{ defaultValue: 'a' }} />
            <input data-testid="after" />
          </div>
        ));
        await act(async () => screen.getByTestId('trigger').focus());
        await user.keyboard('[Enter]');

        const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.tab();
        await waitFor(() => {
          expect(screen.getByTestId('after')).toHaveFocus();
        });
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null);
        });
      });

      it('closes and returns focus to the trigger on Shift+Tab from the input', async () => {
        const { user } = await render(() => <Test root={{ defaultOpen: true }} />);

        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.tab({ shift: true });
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null);
        });
        await waitFor(() => {
          expect(screen.getByTestId('trigger')).toHaveFocus();
        });
      });

      it('keeps focus on the input when the Shift+Tab close is canceled', async () => {
        const { user } = await render(() => (
          <Test
            root={{
              defaultOpen: true,
              onOpenChange(open, eventDetails) {
                if (eventDetails.reason === 'focus-out') {
                  eventDetails.cancel();
                }
              },
            }}
          />
        ));
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.tab({ shift: true });
        expect(screen.getByRole('dialog')).not.toBe(null);
        expect(input).toHaveFocus();
      });

      it('keeps focus on the input when an option is pressed in multiple mode', async () => {
        const { user } = await render(() => <Test root={{ defaultOpen: true, multiple: true }} />);
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.click(screen.getByRole('option', { name: 'France' }));
        expect(screen.getByRole('option', { name: 'France' })).toHaveAttribute(
          'aria-selected',
          'true',
        );
        expect(input).toHaveFocus();
      });
    });

    describe.skipIf(!isJSDOM)('drag to select', () => {
      const { render: renderFakeTimers, clock } = createRenderer({
        clockOptions: { shouldAdvanceTime: true },
      });

      clock.withFakeTimers();

      it('keeps focus on the input after drag-to-select', async () => {
        await renderFakeTimers(() => (
          <Test root={{ multiple: true, highlightItemOnHover: false }} />
        ));
        fireEvent.mouseDown(screen.getByTestId('trigger'));
        const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        const option = screen.getByRole('option', { name: 'Germany' });
        fireEvent.pointerEnter(option, { pointerType: 'mouse' });
        fireEvent.pointerMove(option, { pointerType: 'mouse', buttons: 1, movementY: 8 });
        // Releasing over an unselected option only commits once the selection delay has passed.
        await act(async () => {
          await clock.tick(450);
        });
        fireEvent.mouseUp(option);

        expect(option).toHaveAttribute('aria-selected', 'true');
        expect(input).toHaveFocus();
      });
    });

    describe('typing on the closed trigger', () => {
      it('selects the matching item without opening, like a plain select', async () => {
        const onValueChange = vi.fn();
        const { user } = await render(() => <Test root={{ onValueChange }} />);
        await act(() => screen.getByTestId('trigger').focus());

        await user.keyboard('j');

        expect(onValueChange).toHaveBeenCalledExactlyOnceWith('jp', expect.anything());
        expect(screen.getByTestId('value')).toHaveTextContent('Japan');
        expect(screen.queryByRole('dialog')).toBe(null);
      });

      it('selects an item the query kept after closing does not match', async () => {
        const { user } = await render(() => <Test provider={{ value: 'jap' }} />);
        await act(() => screen.getByTestId('trigger').focus());

        await user.keyboard('f');

        expect(screen.getByTestId('value')).toHaveTextContent('France');
      });

      it('opens with an empty query afterwards', async () => {
        const { user } = await render(() => <Test />);
        const trigger = screen.getByTestId('trigger');
        await act(() => trigger.focus());
        await user.keyboard('j');

        await user.click(trigger);

        const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
        expect(input).toHaveValue('');
        expect(screen.getAllByRole('option')).toHaveLength(4);
      });

      it.skipIf(isJSDOM)(
        'does not select a matching item when typing in the input while it animates out',
        async () => {
          globalThis.BASE_UI_ANIMATIONS_DISABLED = false;
          const style = document.createElement('style');
          style.textContent =
            '@keyframes select-filter-exit{to{opacity:0}}[role="dialog"][data-ending-style]{animation:select-filter-exit 10s linear}';
          document.head.appendChild(style);
          onTestFinished(() => style.remove());

          const onValueChange = vi.fn();
          const { user } = await render(() => <Test root={{ onValueChange }} />);
          await user.click(screen.getByTestId('trigger'));
          const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
          await waitFor(() => {
            expect(input).toHaveFocus();
          });
          await user.keyboard('[Escape]');
          await waitFor(() => {
            expect(screen.getByRole('dialog')).toHaveAttribute('data-ending-style');
          });
          expect(input).toHaveFocus();

          await user.keyboard('j');

          expect(onValueChange).not.toHaveBeenCalled();
        },
      );
    });

    describe('disabled options', () => {
      function DisabledTest(props: { onValueChange: () => void }) {
        return (
          <Select.FilterProvider>
            <Select.Root defaultOpen onValueChange={props.onValueChange}>
              <Select.Trigger />
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Input aria-label="Filter" />
                    <Select.List>
                      <Select.Item value="a" disabled>
                        Apple
                      </Select.Item>
                      <Select.Item value="b">Banana</Select.Item>
                    </Select.List>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Select.FilterProvider>
        );
      }

      it('does not select or close on a click', async () => {
        const onValueChange = vi.fn();
        const { user } = await render(() => <DisabledTest onValueChange={onValueChange} />);

        await user.click(screen.getByRole('option', { name: 'Apple' }));

        expect(onValueChange).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).toBeVisible();
      });

      it('does not select or close on Enter while highlighted', async () => {
        const onValueChange = vi.fn();
        const { user } = await render(() => <DisabledTest onValueChange={onValueChange} />);
        const input = screen.getByRole('searchbox', { name: 'Filter' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        await user.keyboard('[ArrowDown]');
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Apple' }).id,
        );

        await user.keyboard('[Enter]');

        expect(onValueChange).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).toBeVisible();
      });

      it('filters a disabled option like any other', async () => {
        const { user } = await render(() => <DisabledTest onValueChange={() => {}} />);
        const input = screen.getByRole('searchbox', { name: 'Filter' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });

        await user.keyboard('app');

        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
          'Apple',
        ]);
      });
    });

    describe('screen reader focus on the list', () => {
      // Safari VoiceOver focuses the list as its cursor moves onto it, without pointer events.
      async function focusList(root?: Partial<Select.Root.Props<string, boolean>>) {
        const view = await render(() => <Test root={{ defaultOpen: true, ...root }} />);
        const input = screen.getByRole('searchbox', { name: 'Filter countries' });
        await waitFor(() => {
          expect(input).toHaveFocus();
        });
        const list = screen.getByRole('listbox');
        await act(async () => list.focus());
        expect(list).toHaveFocus();
        return { ...view, input, list };
      }

      it('moves the highlight in place and points the list at it', async () => {
        const { user, list } = await focusList();
        expect(list).not.toHaveAttribute('aria-activedescendant');

        await user.keyboard('[ArrowDown]');
        expect(list).toHaveFocus();
        expect(list).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Australia' }).id,
        );

        await user.keyboard('[ArrowDown]');
        expect(list).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'France' }).id,
        );
      });

      it('selects the highlighted option with Enter', async () => {
        const onValueChange = vi.fn();
        const { user } = await focusList({ onValueChange });

        await user.keyboard('[ArrowDown][ArrowDown][Enter]');

        expect(onValueChange).toHaveBeenCalledExactlyOnceWith('fr', expect.anything());
      });

      it('jumps to the first and last options with Home and End', async () => {
        const { user, list } = await focusList();
        await user.keyboard('[ArrowDown][End]');
        expect(list).toHaveFocus();
        expect(list).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Japan' }).id,
        );

        await user.keyboard('[Home]');
        expect(list).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('option', { name: 'Australia' }).id,
        );
      });

      it('selects the highlighted option with Space', async () => {
        const onValueChange = vi.fn();
        const { user } = await focusList({ onValueChange });

        await user.keyboard('[ArrowDown][ArrowDown][Space]');

        expect(onValueChange).toHaveBeenCalledExactlyOnceWith('fr', expect.anything());
      });

      it('moves a typed character into the input', async () => {
        const { user, input } = await focusList();

        await user.keyboard('g');

        expect(input).toHaveFocus();
        expect(input).toHaveValue('g');
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
          'Germany',
        ]);
      });

      it('moves a character typed on a focused option into the input', async () => {
        const { user, input } = await focusList();
        const option = screen.getByRole('option', { name: 'France' });
        await act(async () => option.focus());
        expect(option).toHaveFocus();

        await user.keyboard('g');

        expect(input).toHaveFocus();
        expect(input).toHaveValue('g');
      });

      it('returns focus to the input when the highlight steps out past the first option', async () => {
        const { user, input, list } = await focusList();
        await user.keyboard('[ArrowDown]');
        expect(list).toHaveAttribute('aria-activedescendant');

        await user.keyboard('[ArrowUp]');

        expect(input).toHaveFocus();
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });
    });

    describe('query lifecycle', () => {
      it.skipIf(isJSDOM)(
        'keeps externally filtered options while the popup animates out',
        async () => {
          globalThis.BASE_UI_ANIMATIONS_DISABLED = false;
          const style = document.createElement('style');
          style.textContent =
            '@keyframes select-filter-exit{to{opacity:0}}[role="dialog"][data-ending-style]{animation:select-filter-exit 10s linear}';
          document.head.appendChild(style);
          onTestFinished(() => style.remove());
          const onQueryChange = vi.fn();

          function ExternalFilter() {
            const [query, setQuery] = createSignal('', { ownedWrite: true });
            // Matches the country code, which the built-in filter wouldn't match in the label.
            const results = () => countries.filter((country) => country.value.includes(query()));
            return (
              <Test
                items={results()}
                provider={{
                  filter: null,
                  value: query(),
                  onValueChange(nextQuery, details) {
                    onQueryChange(nextQuery, details.reason);
                    setQuery(nextQuery);
                  },
                }}
              />
            );
          }

          const { user } = await render(() => <ExternalFilter />);
          await user.click(screen.getByTestId('trigger'));
          const input = await screen.findByRole('searchbox', { name: 'Filter countries' });
          await waitFor(() => {
            expect(input).toHaveFocus();
          });
          await user.keyboard('jp');
          expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
            'Japan',
          ]);

          await user.keyboard('[Escape]');
          const popup = screen.getByRole('dialog');
          await waitFor(() => {
            expect(popup).toHaveAttribute('data-ending-style');
          });
          expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
            'Japan',
          ]);
          expect(onQueryChange).not.toHaveBeenCalledWith('', 'popup-close');

          popup.getAnimations().forEach((animation) => animation.finish());
          await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBe(null);
          });
          expect(onQueryChange).toHaveBeenLastCalledWith('', 'popup-close');
        },
      );

      it('keeps a controlled query across a close', async () => {
        function Controlled() {
          const [query, setQuery] = createSignal('jap', { ownedWrite: true });
          return (
            <Test
              provider={{
                value: query(),
                onValueChange(nextQuery, details) {
                  if (details.reason !== 'popup-close') {
                    setQuery(nextQuery);
                  }
                },
              }}
            />
          );
        }

        const { user } = await render(() => <Controlled />);
        const trigger = screen.getByTestId('trigger');
        await user.click(trigger);
        await screen.findByRole('searchbox', { name: 'Filter countries' });
        expect(screen.getAllByRole('option')).toHaveLength(1);

        await user.keyboard('[Escape]');
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBe(null);
        });

        await user.click(trigger);
        const reopenedInput = await screen.findByRole('searchbox', { name: 'Filter countries' });
        expect(reopenedInput).toHaveValue('jap');
        expect(screen.getAllByRole('option')).toHaveLength(1);
      });
    });

    describe('forms', () => {
      it('works inside a Field with the label naming the dialog and the list', async () => {
        await render(() => (
          <Field.Root>
            <Field.Label>Region</Field.Label>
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
                        <Select.Item value="eu">Europe</Select.Item>
                      </Select.List>
                    </Select.Popup>
                  </Select.Positioner>
                </Select.Portal>
              </Select.Root>
            </Select.FilterProvider>
          </Field.Root>
        ));

        expect(screen.getByRole('dialog', { name: 'Region' })).not.toBe(null);
        expect(screen.getByRole('listbox', { name: 'Region' })).not.toBe(null);
      });
    });

    describe.skipIf(isJSDOM)('scroll arrows', () => {
      it('hides the down arrow once the filtered list no longer scrolls', async () => {
        const { user } = await render(() => (
          <Select.FilterProvider>
            <Select.Root defaultOpen>
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Input aria-label="Filter" />
                    <Select.ScrollUpArrow data-testid="up" />
                    <Select.List style={{ 'max-height': '40px', 'overflow-y': 'auto' }}>
                      {countries.map((country) => (
                        <Select.Item value={country.value} style={{ height: '30px' }}>
                          {country.label}
                        </Select.Item>
                      ))}
                    </Select.List>
                    <Select.ScrollDownArrow data-testid="down" />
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
        await waitFor(() => {
          expect(screen.getByTestId('down')).toHaveAttribute('data-visible');
        });

        await user.keyboard('jap');
        await waitFor(() => {
          expect(screen.queryByTestId('down')).toBe(null);
        });
      });
    });
  });
});
