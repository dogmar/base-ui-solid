import { For, createSignal, flush, omit } from 'solid-js';
import { renderWithProps, act, createRenderer, resetBrowserPointer } from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Menu } from '@base-ui/solid/menu';
import type { JSX } from '@solidjs/web';
import { Portal } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import * as FilterDropdown from '../../../test/filterDropdown';
import { NOOP } from '../../base-utils/empty';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { resolvePopupLabel } from '../../internals/resolvePopupLabel';
import { mergeProps } from '../../merge-props';
import { useFilterDropdownPopup } from '../popup/useFilterDropdownPopup';
import { useFilterDropdownRootContext } from './FilterDropdownRootContext';
import { FilterDropdownRoot } from './FilterDropdownRoot';
import { FilterDropdownInput } from '../input/FilterDropdownInput';
import { FilterDropdownList } from '../list/FilterDropdownList';
import { FilterDropdownClear } from '../clear/FilterDropdownClear';
import { FilterDropdownEmpty } from '../empty/FilterDropdownEmpty';
import { useFilterDropdownItem } from '../item/useFilterDropdownItem';

// Menu-shaped hosts for testing the filter engine without a floating popup or navigation.
function Popup(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const otherProps = omit(props, 'id', 'children');
  const id = useBaseUiId(() => props.id as string | undefined);
  const context = useFilterDropdownRootContext();
  const interactionProps = useFilterDropdownPopup(() => 'vertical', 'Menu');
  const merged = () =>
    mergeProps(
      { id: id(), role: 'dialog', 'aria-labelledby': context.triggerId },
      interactionProps,
      otherProps as any,
    );
  return <div {...merged()}>{props.children}</div>;
}

function List(props: FilterDropdownList.Props & { 'data-testid'?: string }) {
  const context = useFilterDropdownRootContext();
  return (
    <FilterDropdownList
      {...props}
      internalProps={{
        role: 'menu',
        get 'aria-labelledby'() {
          return resolvePopupLabel(props, null, context.triggerId ?? null);
        },
      }}
    />
  );
}

function Item(props: { children: JSX.Element; label?: string }) {
  const item = useFilterDropdownItem({
    get label() {
      return props.label;
    },
  });
  return (
    <>
      {item.visible() ? (
        <div role="menuitem" ref={item.ref}>
          {props.children}
        </div>
      ) : null}
    </>
  );
}

function TestFilterDropdownRoot(
  props: Omit<FilterDropdownRoot.Props, 'listRef' | 'getActiveIndex' | 'setActiveIndex'>,
) {
  const listRef = { current: [] as Array<HTMLElement | null> };
  return (
    <FilterDropdownRoot
      {...props}
      listRef={listRef}
      getActiveIndex={getNoActiveIndex}
      setActiveIndex={NOOP}
    />
  );
}

function ControlledFilterDropdownRoot(props: {
  children: JSX.Element;
  initialValue?: string;
  onValueChange?: FilterDropdownRoot.Props['onValueChange'];
}) {
  const [value, setValue] = createSignal(props.initialValue ?? '');
  return (
    <TestFilterDropdownRoot
      open
      value={value()}
      onValueChange={(nextValue, eventDetails) => {
        props.onValueChange?.(nextValue, eventDetails);
        setValue(nextValue);
      }}
    >
      {props.children}
    </TestFilterDropdownRoot>
  );
}

function getNoActiveIndex() {
  return null;
}

describe('<FilterDropdown.Root />', () => {
  it('renders the expected markup and ARIA relationships', async () => {
    render(() => (
      <>
        <button type="button" id="host-trigger">
          Choose a country
        </button>
        <TestFilterDropdownRoot open value="" triggerId="host-trigger">
          <Popup>
            <FilterDropdownInput aria-label="Filter countries" />
            <List data-testid="list" />
          </Popup>
        </TestFilterDropdownRoot>
      </>
    ));
    flush();

    const popup = screen.getByRole('dialog', { name: 'Choose a country' });
    const input = screen.getByRole('searchbox', { name: 'Filter countries' });
    const list = screen.getByRole('menu', { name: 'Choose a country' });

    expect(popup).toHaveAttribute('aria-labelledby', 'host-trigger');
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveAttribute('id');
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('inputmode', 'search');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(input).toHaveAttribute('spellcheck', 'false');
    expect(input).toHaveAttribute('autocorrect', 'off');
    expect(input).toHaveAttribute('autocapitalize', 'none');
    expect(input).toHaveAttribute('name', 'search');
    expect(input).toHaveAttribute('form', 'base-ui-filter-input-no-form');
    expect(input).not.toHaveAttribute('aria-expanded');
    expect(list).toHaveAttribute('id');
    expect(list).toHaveAttribute('tabindex', '-1');
    expect(input).toHaveAttribute('aria-controls', list.id);
    expect(input).not.toHaveAttribute('aria-activedescendant');
  });

  it('keeps focus on the input when the list or popup background is clicked', async () => {
    const user = userEvent.setup();
    render(() => (
      <TestFilterDropdownRoot open value="">
        <Popup data-testid="popup">
          <FilterDropdownInput aria-label="Filter countries" />
          <List />
        </Popup>
      </TestFilterDropdownRoot>
    ));
    flush();

    const input = screen.getByRole('searchbox', { name: 'Filter countries' });
    const list = screen.getByRole('menu');

    await user.click(input);
    await user.click(list);
    expect(input).toHaveFocus();

    await user.click(screen.getByTestId('popup'));
    expect(input).toHaveFocus();
  });

  it('focuses the input when the pointer enters or the popup itself receives focus', async () => {
    const user = userEvent.setup();
    render(() => (
      <TestFilterDropdownRoot open value="">
        <Popup data-testid="popup" tabindex={-1}>
          <FilterDropdownInput aria-label="Filter countries" />
          <List>
            <div role="menuitem">Canada</div>
          </List>
        </Popup>
        <button type="button">Outside</button>
      </TestFilterDropdownRoot>
    ));
    flush();

    const input = screen.getByRole('searchbox', { name: 'Filter countries' });
    const outside = screen.getByRole('button', { name: 'Outside' });
    const popup = screen.getByTestId('popup');

    outside.focus();
    expect(outside).toHaveFocus();
    await user.hover(popup);
    expect(input).toHaveFocus();

    outside.focus();
    expect(outside).toHaveFocus();
    popup.focus();
    expect(input).toHaveFocus();
  });

  it('does not focus a parent input when the pointer enters a portalled nested popup', async () => {
    const user = userEvent.setup();
    render(() => (
      <TestFilterDropdownRoot open value="">
        <Popup data-testid="parent-popup">
          <FilterDropdownInput aria-label="Filter parent items" />
          <TestFilterDropdownRoot open value="">
            <Portal mount={document.body}>
              <Popup data-testid="child-popup">
                <FilterDropdownInput aria-label="Filter child items" />
              </Popup>
            </Portal>
          </TestFilterDropdownRoot>
        </Popup>
      </TestFilterDropdownRoot>
    ));
    flush();

    const parentInput = screen.getByRole('searchbox', { name: 'Filter parent items' });
    const childInput = screen.getByRole('searchbox', { name: 'Filter child items' });

    parentInput.focus();
    await user.hover(screen.getByTestId('child-popup'));

    expect(childInput).toHaveFocus();
  });

  it('updates relationships when id props change', async () => {
    const user = userEvent.setup();
    function App() {
      const [version, setVersion] = createSignal('first');
      return (
        <TestFilterDropdownRoot open value="">
          <Popup>
            <FilterDropdownInput aria-label="Filter actions" />
            <List id={`${version()}-list`} />
            <button type="button" onClick={() => setVersion('second')}>
              Change ids
            </button>
          </Popup>
        </TestFilterDropdownRoot>
      );
    }

    render(() => <App />);
    flush();
    const input = screen.getByRole('searchbox', { name: 'Filter actions' });
    const list = screen.getByRole('menu');
    expect(input).toHaveAttribute('aria-controls', 'first-list');

    await user.click(screen.getByRole('button', { name: 'Change ids' }));
    flush();

    expect(input).toHaveAttribute('aria-controls', 'second-list');
    expect(list).toHaveAttribute('id', 'second-list');
  });

  it('filters registered items by the query', async () => {
    const user = userEvent.setup();
    render(() => (
      <ControlledFilterDropdownRoot>
        <Popup>
          <FilterDropdownInput aria-label="Filter countries" />
          <List>
            <Item>Canada</Item>
            <Item>Cameroon</Item>
            <Item label="Germany">Deutschland</Item>
          </List>
        </Popup>
      </ControlledFilterDropdownRoot>
    ));
    flush();

    const input = screen.getByRole('searchbox', { name: 'Filter countries' });
    expect(screen.getAllByRole('menuitem')).toHaveLength(3);

    await user.type(input, 'cam');
    await waitFor(() => {
      expect(screen.getAllByRole('menuitem')).toHaveLength(1);
    });
    expect(screen.getByRole('menuitem')).toHaveTextContent('Cameroon');

    await user.clear(input);
    await user.type(input, 'germ');
    await waitFor(() => {
      expect(screen.getAllByRole('menuitem')).toHaveLength(1);
    });
    expect(screen.getByRole('menuitem')).toHaveTextContent('Deutschland');

    await user.clear(input);
    await waitFor(() => {
      expect(screen.getAllByRole('menuitem')).toHaveLength(3);
    });
  });

  it('shows Empty only when no item matches', async () => {
    const user = userEvent.setup();
    render(() => (
      <ControlledFilterDropdownRoot>
        <Popup>
          <FilterDropdownInput aria-label="Filter countries" />
          <FilterDropdownEmpty>No matches</FilterDropdownEmpty>
          <List>
            <Item>Canada</Item>
          </List>
        </Popup>
      </ControlledFilterDropdownRoot>
    ));
    flush();
    await Promise.resolve();
    flush();

    expect(screen.queryByRole('status')).toBe(null);

    await user.type(screen.getByRole('searchbox'), 'zz');
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('No matches');
    });
    expect(screen.queryByRole('menuitem')).toBe(null);
  });

  it('keeps the live region in sync with a changing Empty message', async () => {
    const user = userEvent.setup();
    function App() {
      const [value, setValue] = createSignal('zz');
      return (
        <TestFilterDropdownRoot open value={value()} onValueChange={setValue}>
          <Popup>
            <FilterDropdownInput aria-label="Filter countries" />
            <FilterDropdownEmpty>No matches for {value()}</FilterDropdownEmpty>
            <List />
          </Popup>
        </TestFilterDropdownRoot>
      );
    }

    render(() => <App />);
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('No matches for zz');
    });

    await user.type(screen.getByRole('searchbox', { name: 'Filter countries' }), 'q');

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('No matches for zzq');
    });
  });

  it('snaps the input back when a controlled query rejects the edit', async () => {
    const onValueChange = vi.fn();
    render(() => (
      <TestFilterDropdownRoot open value="ab" onValueChange={onValueChange}>
        <Popup>
          <FilterDropdownInput aria-label="Filter" />
        </Popup>
      </TestFilterDropdownRoot>
    ));
    flush();

    const input = screen.getByRole('searchbox') as HTMLInputElement;
    expect(input.value).toBe('ab');
    fireEvent.input(input, { target: { value: 'abc' } });
    expect(onValueChange).toHaveBeenCalledWith(
      'abc',
      expect.objectContaining({ reason: 'input-change' }),
    );
    await waitFor(() => {
      expect(input.value).toBe('ab');
    });
  });

  beforeEach(resetBrowserPointer);

  const { render: renderUpstream } = createRenderer();

  it('does not focus a parent input when the pointer enters an inline nested popup', async () => {
    const { user } = await renderUpstream(() => (
      <TestFilterDropdownRoot open value="">
        <FilterDropdown.Popup id={undefined} data-testid="parent-popup">
          <FilterDropdown.Input aria-label="Filter parent items" />
          <TestFilterDropdownRoot open value="">
            <FilterDropdown.Popup id={undefined} data-testid="child-popup">
              <FilterDropdown.Input aria-label="Filter child items" />
            </FilterDropdown.Popup>
          </TestFilterDropdownRoot>
        </FilterDropdown.Popup>
      </TestFilterDropdownRoot>
    ));

    const parentInput = screen.getByRole('searchbox', { name: 'Filter parent items' });
    const childInput = screen.getByRole('searchbox', { name: 'Filter child items' });

    await act(async () => {
      parentInput.focus();
    });
    await user.hover(screen.getByTestId('child-popup'));

    expect(childInput).toHaveFocus();
  });

  it('releases id overrides when their props are removed', async () => {
    function App() {
      const [customIds, setCustomIds] = createSignal(true);

      return (
        <TestFilterDropdownRoot open value="">
          <FilterDropdown.Popup id={customIds() ? 'custom-popup' : undefined}>
            <FilterDropdown.Input aria-label="Filter actions" />
            <FilterDropdown.List id={customIds() ? 'custom-list' : undefined} />
            <button type="button" onClick={() => setCustomIds(false)}>
              Remove ids
            </button>
          </FilterDropdown.Popup>
        </TestFilterDropdownRoot>
      );
    }

    const { user } = await renderUpstream(() => <App />);
    const popup = screen.getByRole('dialog');
    const input = screen.getByRole('searchbox', { name: 'Filter actions' });
    const list = screen.getByRole('menu');

    await user.click(screen.getByRole('button', { name: 'Remove ids' }));

    await waitFor(() => {
      expect(popup).not.toHaveAttribute('id', 'custom-popup');
    });
    expect(list).not.toHaveAttribute('id', 'custom-list');
    // Removing an explicit id must return the element to its generated one, not leave it dangling.
    expect(popup.id).not.toBe('');
    expect(input.getAttribute('aria-controls')).toBe(list.id);
  });

  describe('prop: filter with null', () => {
    it('clears a stale highlight when the item set changes', async () => {
      function ServerResults(props: { items: string[] }) {
        return (
          <Menu.FilterProvider filter={null}>
            <Menu.Root defaultOpen>
              <Menu.Trigger>Actions</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input aria-label="Filter actions" />
                    <Menu.List>
                      <For each={props.items}>{(item) => <Menu.Item>{item}</Menu.Item>}</For>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
        );
      }

      const { user, setProps } = await renderWithProps(renderUpstream, ServerResults, {
        items: ['A', 'B', 'C'],
      });

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      // `null` runs no match pass, but the query still has to change for the highlight to be
      // reconciled against the new results.
      fireEvent.input(input, { target: { value: 'q' } });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('[ArrowDown][ArrowDown][ArrowDown]');

      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'C' }).id,
        );
      });

      // Results swap under the highlight. Leaving `activeIndex` alone would point the cursor at
      // whatever moved into that slot, and Enter would run an item the user never chose.
      await setProps({ items: ['X', 'Y', 'Z'] });

      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });
    });

    it('keeps autoHighlight seeding the first item', async () => {
      function ServerResults(props: { items: string[] }) {
        return (
          <Menu.FilterProvider autoHighlight filter={null}>
            <Menu.Root defaultOpen>
              <Menu.Trigger>Actions</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input aria-label="Filter actions" />
                    <Menu.List>
                      <For each={props.items}>{(item) => <Menu.Item>{item}</Menu.Item>}</For>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
        );
      }

      const { setProps } = await renderWithProps(renderUpstream, ServerResults, {
        items: ['A', 'B'],
      });
      const input = screen.getByRole('searchbox', { name: 'Filter actions' });

      // The consumer owns matching, so the rendered set never changes here. Seeding must still
      // follow the query.
      fireEvent.input(input, { target: { value: 'q' } });

      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'A' }).id,
        );
      });

      // A query that matches nothing, then results returning, must seed again rather than leave
      // the list unhighlighted.
      await setProps({ items: [] });
      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });

      await setProps({ items: ['X', 'Y'] });

      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'X' }).id,
        );
      });
    });
  });

  it('clears a stale highlight when items change with an empty query', async () => {
    function Results(props: { items: string[] }) {
      return (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <For each={props.items}>{(item) => <Menu.Item>{item}</Menu.Item>}</For>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      );
    }

    const { user, setProps } = await renderWithProps(renderUpstream, Results, {
      items: ['A', 'B'],
    });
    const input = screen.getByRole('searchbox', { name: 'Filter actions' });
    await waitFor(() => {
      expect(input).toHaveFocus();
    });

    await user.keyboard('[ArrowDown][ArrowDown]');
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('menuitem', { name: 'B' }).id,
    );

    await setProps({ items: ['B', 'A'] });

    await waitFor(() => {
      expect(input).not.toHaveAttribute('aria-activedescendant');
    });
  });
});

describe('<FilterDropdown.Clear />', () => {
  it('does not render when the filter value is empty', async () => {
    render(() => (
      <ControlledFilterDropdownRoot>
        <Popup>
          <FilterDropdownInput aria-label="Filter" />
          <FilterDropdownClear data-testid="clear" />
        </Popup>
      </ControlledFilterDropdownRoot>
    ));
    flush();

    expect(screen.queryByTestId('clear')).toBe(null);
  });

  it('clears the filter value and focuses the input when clicked', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(() => (
      <ControlledFilterDropdownRoot initialValue="can" onValueChange={onValueChange}>
        <Popup>
          <FilterDropdownInput aria-label="Filter countries" />
          <FilterDropdownClear aria-label="Clear filter" />
        </Popup>
      </ControlledFilterDropdownRoot>
    ));
    flush();

    const input = screen.getByRole('searchbox', { name: 'Filter countries' });
    expect(input).toHaveValue('can');
    expect(screen.getByLabelText('Clear filter')).toHaveAttribute('aria-hidden', 'true');
    await user.click(screen.getByLabelText('Clear filter'));
    flush();

    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(screen.queryByLabelText('Clear filter')).toBe(null);
    expect(onValueChange).toHaveBeenLastCalledWith(
      '',
      expect.objectContaining({ reason: 'clear-press' }),
    );
  });

  it('does nothing when disabled', async () => {
    const user = userEvent.setup();
    render(() => (
      <ControlledFilterDropdownRoot initialValue="can">
        <Popup>
          <FilterDropdownInput aria-label="Filter countries" />
          <FilterDropdownClear aria-label="Clear filter" disabled />
        </Popup>
      </ControlledFilterDropdownRoot>
    ));
    flush();

    const clear = screen.getByLabelText('Clear filter');
    expect(clear).toBeDisabled();

    await user.click(clear);

    expect(screen.getByRole('searchbox', { name: 'Filter countries' })).toHaveValue('can');
  });

  it('ignores a click on a disabled non-native button', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(() => (
      <ControlledFilterDropdownRoot initialValue="can" onValueChange={onValueChange}>
        <Popup>
          <FilterDropdownInput aria-label="Filter countries" />
          <FilterDropdownClear
            aria-label="Clear filter"
            disabled
            nativeButton={false}
            render={(props) => <div {...props} />}
          />
        </Popup>
      </ControlledFilterDropdownRoot>
    ));
    flush();

    await user.click(screen.getByLabelText('Clear filter'));

    expect(onValueChange).not.toHaveBeenCalled();
  });
});
