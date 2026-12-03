import { For, createSignal, flush } from 'solid-js';
import { isJSDOM, createRenderer, describeConformance } from '#test-utils';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JSX } from '@solidjs/web';
import userEvent from '@testing-library/user-event';
import { useComboboxRootContext } from '../root/ComboboxRootContext';
import type { HTMLProps } from '../../internals/types';
import { Combobox } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function TestCombobox(props: { rootProps?: any; children?: JSX.Element }): JSX.Element {
  return (
    <Combobox.Root {...(props.rootProps ?? {})}>
      <Combobox.Input data-testid="input" />
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.List>{props.children}</Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

describe('<Combobox.Item />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders with role option and an id derived from the root id', async () => {
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true, id: 'fruits' }}>
        <Combobox.Item value="a">a</Combobox.Item>
        <Combobox.Item value="b">b</Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    const options = screen.getAllByRole('option');
    expect(options[0].id).toBe('fruits-0');
    expect(options[1].id).toBe('fruits-1');
  });

  it('marks the selected item with aria-selected and data-selected', async () => {
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true, defaultValue: 'b' }}>
        <Combobox.Item value="a">a</Combobox.Item>
        <Combobox.Item value="b">b</Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    const selected = screen.getByText('b');
    await waitFor(() => {
      expect(selected).toHaveAttribute('aria-selected', 'true');
    });
    expect(selected).toHaveAttribute('data-selected');
    expect(screen.getByText('a')).toHaveAttribute('aria-selected', 'false');
  });

  it('renders the ItemIndicator only for the selected item', async () => {
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true, defaultValue: 'b' }}>
        <Combobox.Item value="a">
          a
          <Combobox.ItemIndicator data-testid="indicator-a" />
        </Combobox.Item>
        <Combobox.Item value="b">
          b
          <Combobox.ItemIndicator data-testid="indicator-b" />
        </Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    expect(screen.queryByTestId('indicator-a')).toBeNull();
    expect(screen.getByTestId('indicator-b')).toBeInTheDocument();
  });

  it('calls a custom onClick handler alongside selection', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onValueChange = vi.fn();
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true, onValueChange }}>
        <Combobox.Item value="a" onClick={onClick}>
          a
        </Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    await user.click(screen.getByText('a'));
    await flushMicrotasks();

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('respects an explicit index prop', async () => {
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true, id: 'fruits' }}>
        <Combobox.Item value="a" index={0}>
          a
        </Combobox.Item>
        <Combobox.Item value="b" index={1}>
          b
        </Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    expect(screen.getByText('a').id).toBe('fruits-0');
    expect(screen.getByText('b').id).toBe('fruits-1');
  });

  it('highlights on pointer hover', async () => {
    const user = userEvent.setup();
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true }}>
        <Combobox.Item value="a">a</Combobox.Item>
        <Combobox.Item value="b">b</Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    const option = screen.getByText('b');
    await user.hover(option);
    await flushMicrotasks();

    await waitFor(() => {
      expect(option).toHaveAttribute('data-highlighted');
    });
  });

  describeConformance(
    (props) => <Combobox.Item {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <Combobox.Root>{node()}</Combobox.Root>);
      },
    }),
  );

  it('selects item and closes in single mode', async () => {
    await renderUpstream(() => (
      <Combobox.Root defaultOpen>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="one">one</Combobox.Item>
                <Combobox.Item value="two">two</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));

    const input = screen.getByTestId('input');
    fireEvent.click(screen.getByRole('option', { name: 'two' }));
    await flushMicrotasks();

    expect(input).toHaveValue('two');
    expect(screen.queryByRole('listbox')).toBe(null);
  });

  describe('prop: onClick', () => {
    it('calls onClick when clicked with a pointer', async () => {
      const handleClick = vi.fn();
      const { user } = await renderUpstream(() => (
        <Combobox.Root items={['apple', 'banana']} openOnInputClick>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => (
                    <Combobox.Item value={item} onClick={handleClick}>
                      {item}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);

      const option = screen.getByRole('option', { name: 'banana' });
      await user.click(option);

      expect(handleClick.mock.calls.length).toBe(1);
    });

    it('calls onClick when selected with Enter key (via root interaction)', async () => {
      const handleClick = vi.fn();
      const { user } = await renderUpstream(() => (
        <Combobox.Root items={['one', 'two']} openOnInputClick>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => (
                    <Combobox.Item value={item} onClick={handleClick}>
                      {item}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);
      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));

      await user.keyboard('{ArrowDown}');
      await user.keyboard('{Enter}');

      expect(handleClick.mock.calls.length).toBe(1);
    });

    it('does not select the item when onClick prevents Base UI handler', async () => {
      const handleClick = vi.fn((event) => event.preventBaseUIHandler());
      const { user } = await renderUpstream(() => (
        <Combobox.Root defaultOpen>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="one" onClick={handleClick}>
                    one
                  </Combobox.Item>
                  <Combobox.Item value="two">two</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const option = screen.getByRole('option', { name: 'one' });
      await user.click(option);
      await flushMicrotasks();

      const input = screen.getByTestId('input');
      expect(handleClick.mock.calls.length).toBe(1);
      expect(input).toHaveValue('');
      expect(screen.queryByRole('listbox')).not.toBe(null);
    });
  });

  it('does not select disabled item', async () => {
    await renderUpstream(() => (
      <Combobox.Root defaultOpen>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="one">one</Combobox.Item>
                <Combobox.Item value="two" disabled>
                  two
                </Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));

    const input = screen.getByTestId('input');
    fireEvent.click(screen.getByRole('option', { name: 'two' }));
    await flushMicrotasks();

    expect(input).toHaveValue('');
  });

  it('inherits the disabled state from the root', async () => {
    const handleClick = vi.fn();

    const { user } = await renderUpstream(() => (
      <Combobox.Root defaultOpen disabled>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="one" onClick={handleClick}>
                  one
                </Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));

    const item = screen.getByRole('option', { name: 'one' });
    expect(item).toHaveAttribute('data-disabled');

    await user.click(item);
    await flushMicrotasks();

    expect(handleClick).not.toHaveBeenCalled();
    expect(screen.getByTestId('input')).toHaveValue('');
  });

  it('Enter selects highlighted item', async () => {
    const { user } = await renderUpstream(() => (
      <Combobox.Root>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="one">one</Combobox.Item>
                <Combobox.Item value="two">two</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));

    const input = screen.getByTestId('input');
    await user.click(input);
    await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Enter}');

    await waitFor(() => expect(input).toHaveValue('one'));
    expect(screen.queryByRole('listbox')).toBe(null);
  });

  it.skipIf(isJSDOM)('keeps the input focused after selecting an item with touch', async () => {
    const { user } = await renderUpstream(() => (
      <Combobox.Root defaultOpen>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="one">one</Combobox.Item>
                <Combobox.Item value="two">two</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));

    const input = screen.getByTestId('input');
    await user.click(input);
    expect(input).toHaveFocus();

    const option = screen.getByRole('option', { name: 'two' });

    await user.pointer([
      { target: option, keys: '[TouchA>]', pointerName: 'touch' },
      { target: option, keys: '[/TouchA]', pointerName: 'touch' },
    ]);

    await waitFor(() => expect(input).toHaveValue('two'));
    expect(input).toHaveFocus();
  });

  it('prevents default on mousedown so pointer selection does not steal input focus', async () => {
    await renderUpstream(() => (
      <Combobox.Root defaultOpen>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="one">one</Combobox.Item>
                <Combobox.Item value="two">two</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));

    const option = screen.getByRole('option', { name: 'two' });
    const mouseDown = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      button: 0,
    });

    option.dispatchEvent(mouseDown);

    expect(mouseDown.defaultPrevented).toBe(true);
  });

  it('multiple mode toggles selection and stays open', async () => {
    const { user } = await renderUpstream(() => (
      <Combobox.Root multiple>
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
    await user.click(input);
    await waitFor(() => {
      expect(screen.getByRole('listbox')).not.toBe(null);
    });

    const a = screen.getByRole('option', { name: 'a' });
    await user.click(a);
    expect(a).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('listbox')).not.toBe(null);

    await user.click(a);
    expect(a).not.toHaveAttribute('aria-selected', 'true');
  });

  it('reflects selected value with aria-selected when reopening', async () => {
    const { user } = await renderUpstream(() => (
      <Combobox.Root defaultValue="two">
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="one">one</Combobox.Item>
                <Combobox.Item value="two">two</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ));

    const input = screen.getByTestId('input');
    await user.click(input);
    await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));
    await waitFor(() =>
      expect(screen.getByRole('option', { name: 'two' })).toHaveAttribute('aria-selected', 'true'),
    );
  });

  describe('link handling', () => {
    it('clicking a link inside an item does not select or close (anchor with href)', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="one" render="a" href="/somewhere" data-testid="link-one">
                    one
                  </Combobox.Item>
                  <Combobox.Item value="two">two</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');
      const link = screen.getByTestId('link-one');

      // Preserve the component's click handling while preventing the test iframe from navigating.
      link.addEventListener('click', (event) => event.preventDefault(), { once: true });
      await user.click(link);

      await waitFor(() => expect(input.value).toBe(''));
      expect(screen.queryByRole('listbox')).not.toBe(null);
    });

    it('clicking a hash link inside an item does not select and closes popup (anchor with #hash)', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root defaultOpen>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="one" render="a" href="#section" data-testid="link-hash">
                    one
                  </Combobox.Item>
                  <Combobox.Item value="two">two</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');
      const link = screen.getByTestId('link-hash');

      // Preserve the component's click handling while preventing the test iframe from navigating.
      link.addEventListener('click', (event) => event.preventDefault(), { once: true });
      await user.click(link);

      await waitFor(() => expect(input.value).toBe(''));
      expect(screen.queryByRole('listbox')).toBe(null);
    });

    it('clicking an anchor without href behaves like normal item (selects and closes)', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root defaultOpen>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="one" render="a" data-testid="anchor-no-href">
                    one
                  </Combobox.Item>
                  <Combobox.Item value="two">two</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');

      await user.click(screen.getByTestId('anchor-no-href'));

      await waitFor(() => expect(input.value).toBe('one'));
      expect(screen.queryByRole('listbox')).toBe(null);
    });
  });

  describe('virtualized without explicit index', () => {
    it('does not register an item missing from the filtered values', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root virtualized items={['one']} defaultOpen>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item>missing value</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      const item = screen.getByRole('option', { name: 'missing value' });

      await user.hover(item);

      expect(input).not.toHaveAttribute('aria-activedescendant');
      expect(item).not.toHaveAttribute('data-highlighted');
      expect(item).not.toHaveAttribute('id');
    });

    function VirtualizedItems() {
      const items = Combobox.useFilteredItems<string>();
      return (
        <For each={items()}>{(item) => <Combobox.Item value={item}>{item}</Combobox.Item>}</For>
      );
    }

    function VirtualizedCombobox() {
      return (
        <Combobox.Root virtualized items={['one', 'two', 'three', 'four', 'five']}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <VirtualizedItems />
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      );
    }

    it('selects the highlighted filtered item with the keyboard after filtering', async () => {
      const { user } = await renderUpstream(() => <VirtualizedCombobox />);

      const input = screen.getByTestId('input');
      await user.click(input);
      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));

      // Narrows the list to items containing "f" ("four", "five"), which sat at full-list
      // indices 3 and 4. The first filtered item is now "four", not "one".
      await user.type(input, 'f');
      await waitFor(() => expect(screen.queryByRole('option', { name: 'one' })).toBe(null));
      expect(screen.getByRole('option', { name: 'four' })).not.toBe(null);

      await user.keyboard('{ArrowDown}');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(input).toHaveValue('four'));
      expect(screen.queryByRole('listbox')).toBe(null);
    });

    it('selects the clicked filtered item after filtering', async () => {
      const { user } = await renderUpstream(() => <VirtualizedCombobox />);

      const input = screen.getByTestId('input');
      await user.click(input);
      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));

      await user.type(input, 'f');
      await waitFor(() => expect(screen.queryByRole('option', { name: 'one' })).toBe(null));

      await user.click(screen.getByRole('option', { name: 'five' }));

      await waitFor(() => expect(input).toHaveValue('five'));
      expect(screen.queryByRole('listbox')).toBe(null);
    });

    it('registers a rendered window at its filtered indexes', async () => {
      function ListRefProbe() {
        const store = useComboboxRootContext();
        const [snapshot, setSnapshot] = createSignal('');

        return (
          <button
            type="button"
            data-testid="refresh-list-ref"
            onClick={() => {
              const list = store.context.listRef.current;
              setSnapshot(
                Array.from(
                  { length: list.length },
                  (_, index) => list[index]?.textContent ?? '',
                ).join('|'),
              );
            }}
          >
            {snapshot()}
          </button>
        );
      }

      function WindowedItems() {
        const items = Combobox.useFilteredItems<string>();
        return (
          <For each={items().slice(2, 4)}>
            {(item) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </For>
        );
      }

      const { user } = await renderUpstream(() => (
        <Combobox.Root virtualized items={['one', 'two', 'three', 'four', 'five']}>
          <Combobox.Input data-testid="input" />
          <ListRefProbe />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <WindowedItems />
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      await user.click(screen.getByTestId('input'));
      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));
      fireEvent.click(screen.getByTestId('refresh-list-ref'));

      expect(screen.getByTestId('refresh-list-ref')).toHaveTextContent('||three|four|');
    });
  });

  describe('prop: index', () => {
    it('updates the highlight on hover in a non-virtualized list', async () => {
      const items = ['apple', 'banana', 'cherry'];
      const { user } = await renderUpstream(() => (
        <Combobox.Root items={items} defaultOpen autoHighlight>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {items.map((item, index) => (
                    <Combobox.Item value={item} index={index}>
                      {item}
                    </Combobox.Item>
                  ))}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));

      const banana = screen.getByRole('option', { name: 'banana' });
      await user.hover(banana);
      await waitFor(() => {
        expect(banana).toHaveAttribute('data-highlighted');
      });

      const cherry = screen.getByRole('option', { name: 'cherry' });
      await user.hover(cherry);
      await waitFor(() => {
        expect(cherry).toHaveAttribute('data-highlighted');
      });
      expect(banana).not.toHaveAttribute('data-highlighted');
    });

    it('does not assign an id to an explicitly unregistered item', async () => {
      await renderUpstream(() => (
        <Combobox.Root defaultOpen>
          <Combobox.List>
            <Combobox.Item value="orphan" index={-1}>
              orphan
            </Combobox.Item>
          </Combobox.List>
        </Combobox.Root>
      ));

      expect(screen.getByRole('option', { name: 'orphan' })).not.toHaveAttribute('id');
    });
  });

  describe('virtualized with explicit index', () => {
    function VirtualizedItems() {
      const items = Combobox.useFilteredItems<string>();
      return (
        <For each={items()}>
          {(item, index) => (
            <Combobox.Item value={item} index={index()}>
              {item}
            </Combobox.Item>
          )}
        </For>
      );
    }

    it('selects the highlighted filtered item with the keyboard after filtering', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root virtualized items={['one', 'two', 'three']}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <VirtualizedItems />
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);
      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));

      await user.type(input, 't');
      await waitFor(() => expect(screen.queryByRole('option', { name: 'one' })).toBe(null));

      await user.keyboard('{ArrowDown}');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(input).toHaveValue('two'));
      expect(screen.queryByRole('listbox')).toBe(null);
    });
  });

  // A keystroke that doesn't change which items match must not re-render the items that stay
  // mounted. Items used to re-render on every keystroke because they subscribed to the
  // derived-items context, whose identity changes per keystroke. This guards the split that keeps
  // the common (non-virtualized) path off that context so `React.memo` on `<Combobox.Item>` can
  // bail.
  describe('item re-renders on keystroke', () => {
    it('does not re-render still-mounted items when filtering keeps the same membership', async () => {
      const items = ['apple', 'apricot', 'avocado'];
      const renderSpy = vi.fn();

      function LoggingItem(props: HTMLProps<HTMLDivElement>) {
        renderSpy();
        return <div {...props} />;
      }

      await renderUpstream(() => (
        <Combobox.Root items={items} defaultOpen>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => (
                    <Combobox.Item value={item} render={LoggingItem}>
                      {item}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));
      expect(screen.getAllByRole('option')).toHaveLength(3);

      expect(renderSpy).toHaveBeenCalledTimes(3);
      renderSpy.mockClear();

      // "a" matches all three items, so the filtered set is unchanged and every item stays mounted.
      fireEvent.input(screen.getByTestId('input'), { target: { value: 'a' } });

      await waitFor(() => expect(screen.getByTestId('input')).toHaveValue('a'));
      expect(screen.getAllByRole('option')).toHaveLength(3);

      expect(renderSpy).not.toHaveBeenCalled();
    });
  });
});
