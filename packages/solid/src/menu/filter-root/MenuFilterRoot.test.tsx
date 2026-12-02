/* eslint-disable react/jsx-fragments */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush, For } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function FilterMenu(props: {
  providerProps?: Partial<Menu.FilterProvider.Props>;
  rootProps?: Partial<Menu.Root.Props>;
  children?: JSX.Element;
  beforeList?: JSX.Element;
}) {
  return (
    <Menu.FilterProvider {...props.providerProps}>
      <Menu.Root {...props.rootProps}>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Input aria-label="Filter actions" />
              {props.beforeList}
              <Menu.List data-testid="list">{props.children}</Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menu.FilterProvider>
  );
}

describe('<Menu.FilterProvider><Menu.Root/></Menu.FilterProvider>', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  describe('filtering', () => {
    it('highlights the first item while keeping input focus when opened with the keyboard', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu>
          <Menu.Item>Rename</Menu.Item>
        </FilterMenu>
      ));

      const trigger = screen.getByRole('button', { name: 'Actions' });
      trigger.focus();
      await user.keyboard('[Enter]');
      await flushMicrotasks();

      const input = await screen.findByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'Rename' }).id,
        );
      });
      expect(input).not.toHaveAttribute('data-highlighted');
    });

    it('marks the input focus-visible when the menu is opened with a pointer', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu>
          <Menu.Item>Rename</Menu.Item>
        </FilterMenu>
      ));

      await user.click(screen.getByRole('button', { name: 'Actions' }));
      await flushMicrotasks();

      const input = await screen.findByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      expect(input).toHaveAttribute('data-highlighted');
      expect(input).not.toHaveAttribute('aria-activedescendant');
    });

    it('filters items and activates the highlighted item while focus remains on the input', async () => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      render(() => (
        <FilterMenu>
          <Menu.Item>Apple</Menu.Item>
          <Menu.Item onClick={onClick} closeOnClick={false}>
            Banana
          </Menu.Item>
        </FilterMenu>
      ));

      const trigger = screen.getByRole('button', { name: 'Actions' });
      await user.click(trigger);
      await flushMicrotasks();

      const popup = await screen.findByRole('dialog');
      const list = screen.getByTestId('list');
      const input = screen.getByRole('searchbox', { name: 'Filter actions' });

      expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
      expect(popup).toContainElement(list);
      expect(list).toHaveAttribute('role', 'menu');
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      expect(screen.getByText('Apple')).toHaveAttribute('tabindex', '-1');
      expect(input).not.toHaveAttribute('aria-activedescendant');

      await user.type(input, 'ban');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Apple' })).toBe(null);
      });
      expect(screen.getByRole('menuitem', { name: 'Banana' })).toBeVisible();

      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      expect(input).toHaveFocus();
      const activeItem = screen.getByRole('menuitem', { name: 'Banana' });
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant', activeItem.id);
      });
      expect(activeItem).toHaveAttribute('data-highlighted', '');
      expect(popup).not.toHaveAttribute('aria-activedescendant');

      await user.keyboard('{Enter}');
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('walks the list with the arrow keys and releases the highlight at the end', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu rootProps={{ defaultOpen: true }}>
          <Menu.Item>One</Menu.Item>
          <Menu.Item>Two</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });

      await user.keyboard('[ArrowDown]');
      await flushMicrotasks();
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('menuitem', { name: 'One' }).id,
      );
      await user.keyboard('[ArrowDown]');
      await flushMicrotasks();
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('menuitem', { name: 'Two' }).id,
      );
      await user.keyboard('[ArrowDown]');
      await flushMicrotasks();
      expect(input).not.toHaveAttribute('aria-activedescendant');
      expect(input).toHaveFocus();
    });

    it('automatically highlights the first match after the user types with autoHighlight', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu providerProps={{ autoHighlight: true }} rootProps={{ defaultOpen: true }}>
          <Menu.Item>Apple</Menu.Item>
          <Menu.Item>Banana</Menu.Item>
          <Menu.Item>Blueberry</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      expect(input).not.toHaveAttribute('aria-activedescendant');

      await user.type(input, 'b');
      await flushMicrotasks();

      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'Banana' }).id,
        );
      });

      await user.clear(input);
      await flushMicrotasks();
      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });
    });

    it('hides a group, label included, when the query filters out all of its items', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu rootProps={{ defaultOpen: true }}>
          <Menu.Group data-testid="fruits">
            <Menu.GroupLabel>Fruits</Menu.GroupLabel>
            <Menu.Item>Apple</Menu.Item>
          </Menu.Group>
          <Menu.Group data-testid="vegetables">
            <Menu.GroupLabel>Vegetables</Menu.GroupLabel>
            <Menu.Item>Carrot</Menu.Item>
          </Menu.Group>
        </FilterMenu>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      expect(screen.getByTestId('fruits')).not.toHaveAttribute('hidden');

      await user.type(input, 'car');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('fruits')).toHaveAttribute('hidden');
      });
      expect(screen.getByTestId('vegetables')).not.toHaveAttribute('hidden');
    });

    it('renders Empty when no item matches and removes it once the query matches again', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu
          rootProps={{ defaultOpen: true }}
          beforeList={<Menu.Empty>No actions</Menu.Empty>}
        >
          <Menu.Item>Rename</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      expect(screen.queryByText('No actions')).toBe(null);

      await user.type(input, 'zz');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByRole('status')).toHaveTextContent('No actions');
      });

      await user.clear(input);
      await user.type(input, 're');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByText('No actions')).toBe(null);
      });
      expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeInTheDocument();
    });

    it('clears the query with Menu.Clear and returns focus to the input', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu
          rootProps={{ defaultOpen: true }}
          beforeList={<Menu.Clear aria-label="Clear filter" />}
        >
          <Menu.Item>Rename</Menu.Item>
          <Menu.Item>Delete</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      expect(screen.queryByLabelText('Clear filter')).toBe(null);

      await user.type(input, 'del');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Rename' })).toBe(null);
      });

      input.blur();
      expect(input).not.toHaveFocus();
      fireEvent.click(screen.getByLabelText('Clear filter'));
      await flushMicrotasks();

      expect(input).toHaveValue('');
      expect(input).toHaveFocus();
      await waitFor(() => {
        expect(screen.getAllByRole('menuitem')).toHaveLength(2);
      });
    });

    it('filters each menu item variant without changing its role', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu rootProps={{ defaultOpen: true }}>
          <Menu.Item>Alpha item</Menu.Item>
          <Menu.CheckboxItem>Alpha checkbox</Menu.CheckboxItem>
          <Menu.RadioGroup>
            <Menu.RadioItem value="a">Beta radio</Menu.RadioItem>
          </Menu.RadioGroup>
          <Menu.LinkItem href="#x">Beta link</Menu.LinkItem>
        </FilterMenu>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      await user.type(input, 'alpha');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByRole('menuitemradio')).toBe(null);
      });
      expect(screen.queryByRole('menuitem', { name: 'Beta link' })).toBe(null);
      expect(screen.getByRole('menuitem', { name: 'Alpha item' })).toBeInTheDocument();
      expect(screen.getByRole('menuitemcheckbox', { name: 'Alpha checkbox' })).toBeInTheDocument();
    });

    it('preserves uncontrolled checkbox state while the item is filtered out', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu rootProps={{ defaultOpen: true }}>
          <Menu.CheckboxItem>Bold</Menu.CheckboxItem>
          <Menu.Item>Italic</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      await user.click(screen.getByRole('menuitemcheckbox', { name: 'Bold' }));
      await flushMicrotasks();
      expect(screen.getByRole('menuitemcheckbox', { name: 'Bold' })).toHaveAttribute(
        'aria-checked',
        'true',
      );

      await user.type(input, 'ita');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByRole('menuitemcheckbox')).toBe(null);
      });

      await user.clear(input);
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByRole('menuitemcheckbox', { name: 'Bold' })).toHaveAttribute(
          'aria-checked',
          'true',
        );
      });
    });

    it('prefers the label prop over rendered text for matching', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu rootProps={{ defaultOpen: true }}>
          <Menu.Item label="Germany">Deutschland</Menu.Item>
          <Menu.Item>France</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();

      await user.type(screen.getByRole('searchbox', { name: 'Filter actions' }), 'germ');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getAllByRole('menuitem')).toHaveLength(1);
      });
      expect(screen.getByRole('menuitem')).toHaveTextContent('Deutschland');
    });
  });

  describe('item text', () => {
    it('keeps component-rendered item text after the item is filtered out', async () => {
      const user = userEvent.setup();
      function Label(props: { text: string }) {
        return <span>{props.text}</span>;
      }
      render(() => (
        <FilterMenu rootProps={{ defaultOpen: true }}>
          <Menu.Item>
            <Label text="Rename" />
          </Menu.Item>
          <Menu.Item>Delete</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();
      const input = screen.getByRole('searchbox', { name: 'Filter actions' });

      await user.type(input, 'del');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Rename' })).toBe(null);
      });

      fireEvent.input(input, { target: { value: 'ren' } });
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
      });
    });

    it('re-filters a rendered item whose text changes', async () => {
      const user = userEvent.setup();
      const [label, setLabel] = createSignal('Archive');
      render(() => (
        <FilterMenu rootProps={{ defaultOpen: true }}>
          <Menu.Item>
            <span>{label()}</span>
          </Menu.Item>
          <Menu.Item>Delete</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();

      await user.type(screen.getByRole('searchbox', { name: 'Filter actions' }), 'arch');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Delete' })).toBe(null);
      });
      expect(screen.getByRole('menuitem', { name: 'Archive' })).toBeInTheDocument();

      setLabel('Rename');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryAllByRole('menuitem')).toHaveLength(0);
      });
    });
  });

  describe('prop: filter', () => {
    it('applies a custom filter to item text', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu
          providerProps={{ filter: (text, query) => text.startsWith(query) }}
          rootProps={{ defaultOpen: true }}
        >
          <Menu.Item>Apple</Menu.Item>
          <Menu.Item>Pineapple</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();

      await user.type(screen.getByRole('searchbox', { name: 'Filter actions' }), 'A');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getAllByRole('menuitem')).toHaveLength(1);
      });
      expect(screen.getByRole('menuitem')).toHaveTextContent('Apple');
    });

    it('keeps every item visible when filtering is turned off with null', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu providerProps={{ filter: null }} rootProps={{ defaultOpen: true }}>
          <Menu.Item>Apple</Menu.Item>
          <Menu.Item>Pineapple</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();

      await user.type(screen.getByRole('searchbox', { name: 'Filter actions' }), 'zz');
      await flushMicrotasks();

      expect(screen.getAllByRole('menuitem')).toHaveLength(2);
    });
  });

  describe('prop: filter with null', () => {
    function ServerResults(props: { items: () => string[]; autoHighlight?: boolean }) {
      return (
        <FilterMenu
          providerProps={{ filter: null, autoHighlight: props.autoHighlight }}
          rootProps={{ defaultOpen: true }}
        >
          <For each={props.items()}>{(item) => <Menu.Item>{item}</Menu.Item>}</For>
        </FilterMenu>
      );
    }

    it('clears a stale highlight when the item set changes', async () => {
      const user = userEvent.setup();
      const [items, setItems] = createSignal(['A', 'B', 'C']);
      render(() => <ServerResults items={items} />);
      await flushMicrotasks();

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      fireEvent.input(input, { target: { value: 'q' } });
      await flushMicrotasks();
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('[ArrowDown][ArrowDown][ArrowDown]');
      await flushMicrotasks();

      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'C' }).id,
        );
      });

      // Results swap under the highlight. Leaving `activeIndex` alone would point the cursor at
      // whatever moved into that slot, and Enter would run an item the user never chose.
      setItems(['X', 'Y', 'Z']);
      await flushMicrotasks();

      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });
    });

    it('keeps autoHighlight seeding the first item', async () => {
      const [items, setItems] = createSignal(['A', 'B']);
      render(() => <ServerResults items={items} autoHighlight />);
      await flushMicrotasks();
      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      expect(input).not.toHaveAttribute('aria-activedescendant');

      // The consumer owns matching, so the rendered set never changes here. Seeding must still
      // follow the query.
      fireEvent.input(input, { target: { value: 'q' } });
      await flushMicrotasks();

      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'A' }).id,
        );
      });

      // A query that matches nothing, then results returning, must seed again rather than leave
      // the list unhighlighted.
      setItems([]);
      await flushMicrotasks();
      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });

      setItems(['X', 'Y']);
      await flushMicrotasks();
      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'X' }).id,
        );
      });
    });
  });

  describe('closing with a query', () => {
    it('resets the input value once when the popup closes', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => (
        <FilterMenu providerProps={{ onValueChange }}>
          <Menu.Item>Rename</Menu.Item>
          <Menu.Item>Delete</Menu.Item>
        </FilterMenu>
      ));

      await user.click(screen.getByRole('button', { name: 'Actions' }));
      await flushMicrotasks();
      const input = await screen.findByRole('searchbox', { name: 'Filter actions' });
      await user.type(input, 'del');
      await flushMicrotasks();
      expect(onValueChange).toHaveBeenLastCalledWith(
        'del',
        expect.objectContaining({ reason: 'input-change' }),
      );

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
      const popupCloseCalls = onValueChange.mock.calls.filter(
        ([, details]) => details.reason === 'popup-close',
      );
      expect(popupCloseCalls).toHaveLength(1);

      await user.click(screen.getByRole('button', { name: 'Actions' }));
      await flushMicrotasks();
      const reopenedInput = await screen.findByRole('searchbox', { name: 'Filter actions' });
      expect(reopenedInput).toHaveValue('');
      expect(screen.getAllByRole('menuitem')).toHaveLength(2);
    });

    it('closes on Escape even with a query typed', async () => {
      const user = userEvent.setup();
      render(() => (
        <FilterMenu>
          <Menu.Item>Rename</Menu.Item>
        </FilterMenu>
      ));

      const trigger = screen.getByRole('button', { name: 'Actions' });
      await user.click(trigger);
      await flushMicrotasks();
      const input = await screen.findByRole('searchbox', { name: 'Filter actions' });
      await user.type(input, 'ren');
      await user.keyboard('[Escape]');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBe(null);
      });
      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });
  });

  describe('controlled query', () => {
    it('supports a controlled query', async () => {
      const user = userEvent.setup();
      const [value, setValue] = createSignal('app');
      render(() => (
        <FilterMenu
          providerProps={{
            get value() {
              return value();
            },
            onValueChange: (next) => setValue(next),
          }}
          rootProps={{ defaultOpen: true }}
        >
          <Menu.Item>Apple</Menu.Item>
          <Menu.Item>Banana</Menu.Item>
        </FilterMenu>
      ));
      await flushMicrotasks();

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      expect(input).toHaveValue('app');
      await waitFor(() => {
        expect(screen.getAllByRole('menuitem')).toHaveLength(1);
      });

      setValue('');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getAllByRole('menuitem')).toHaveLength(2);
      });

      await user.type(input, 'ban');
      await flushMicrotasks();
      expect(value()).toBe('ban');
      await waitFor(() => {
        expect(screen.getAllByRole('menuitem')).toHaveLength(1);
      });
      expect(screen.getByRole('menuitem')).toHaveTextContent('Banana');
    });
  });

  describe('parts outside a filterable menu', () => {
    it.each([
      { name: 'Input', part: () => <Menu.Input /> },
      { name: 'Clear', part: () => <Menu.Clear /> },
      { name: 'Empty', part: () => <Menu.Empty /> },
    ])('throws for Menu.$name in a plain menu', ({ name, part }) => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(() =>
        render(() => (
          <Menu.Root>{part()}</Menu.Root>
        )),
      ).toThrow(`Base UI: <Menu.${name}> must be placed in a menu wrapped in <Menu.FilterProvider>.`);
      errorSpy.mockRestore();
    });
  });

  describe('submenus', () => {
    function NestedFilterMenu(props: { filterSubmenu: boolean }) {
      const submenu = () => (
        <Menu.SubmenuRoot>
          <Menu.SubmenuTrigger>Move to folder</Menu.SubmenuTrigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="submenu-popup">
                {props.filterSubmenu ? <Menu.Input aria-label="Filter folders" /> : null}
                <Menu.List>
                  <Menu.Item>Documents</Menu.Item>
                  <Menu.Item>Pictures</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.SubmenuRoot>
      );
      return (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    {props.filterSubmenu ? (
                      <Menu.FilterProvider>{submenu()}</Menu.FilterProvider>
                    ) : (
                      submenu()
                    )}
                    <Menu.Item>Delete</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      );
    }

    it('opens a virtually focused submenu with the keyboard and returns to the parent input', async () => {
      const user = userEvent.setup();
      render(() => <NestedFilterMenu filterSubmenu />);
      await flushMicrotasks();

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });

      await user.keyboard('[ArrowDown]');
      await flushMicrotasks();

      const submenuTrigger = screen.getByRole('menuitem', { name: 'Move to folder' });
      expect(submenuTrigger).toHaveAttribute('aria-haspopup', 'dialog');
      expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);

      await user.keyboard('[ArrowRight]');
      await flushMicrotasks();

      const submenuInput = await screen.findByRole('searchbox', { name: 'Filter folders' });
      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });
      expect(screen.getByTestId('submenu-popup')).toHaveAttribute('role', 'dialog');
      await waitFor(() => {
        expect(submenuInput).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'Documents' }).id,
        );
      });
      expect(parentInput).not.toHaveAttribute('aria-activedescendant');

      await user.keyboard('pic');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Documents' })).toBe(null);
      });
      // The parent list is untouched by the submenu's query.
      expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument();

      await user.clear(submenuInput);
      await user.keyboard('[ArrowLeft]');
      await flushMicrotasks();

      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });
      await waitFor(() => {
        expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);
      });

      await user.keyboard('[ArrowDown]');
      await flushMicrotasks();
      expect(parentInput).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('menuitem', { name: 'Delete' }).id,
      );
    });

    it.each([
      { name: 'a filterable submenu', filterSubmenu: true },
      { name: 'a plain submenu', filterSubmenu: false },
    ])('filters the trigger of $name out of the parent list', async ({ filterSubmenu }) => {
      const user = userEvent.setup();
      render(() => <NestedFilterMenu filterSubmenu={filterSubmenu} />);
      await flushMicrotasks();

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      expect(screen.getByRole('menuitem', { name: 'Move to folder' })).toBeInTheDocument();

      await user.type(parentInput, 'del');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Move to folder' })).toBe(null);
      });
      expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument();

      await user.clear(parentInput);
      await user.type(parentInput, 'move');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByRole('menuitem', { name: 'Move to folder' })).toBeInTheDocument();
      });
      expect(screen.queryByRole('menuitem', { name: 'Delete' })).toBe(null);
    });

    it('closes the submenu when the query filters out its trigger', async () => {
      const user = userEvent.setup();
      render(() => <NestedFilterMenu filterSubmenu={false} />);
      await flushMicrotasks();

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });
      await user.keyboard('[ArrowDown][ArrowRight]');
      await flushMicrotasks();
      await screen.findByTestId('submenu-popup');

      parentInput.focus();
      fireEvent.input(parentInput, { target: { value: 'del' } });
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByTestId('submenu-popup')).toBe(null);
      });
      expect(screen.queryByRole('menuitem', { name: 'Move to folder' })).toBe(null);
    });
  });
});
