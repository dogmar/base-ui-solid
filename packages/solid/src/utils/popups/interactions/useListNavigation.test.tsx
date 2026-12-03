import { act, isJSDOM, useTestInteractions } from '#test-utils';
import { vi, it, describe, expect } from 'vitest';
import { createMemo, createSignal, flush, onCleanup, For, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { createRef } from '../../../solid-utils/refs';
import { FloatingFocusManager } from '../focus/FloatingFocusManager';
import { FloatingPortal } from '../portal/FloatingPortal';
import { useClick } from './useClick';
import { useDismiss } from './useDismiss';
import { gridNavigation } from './gridNavigation';
import { gridNavigationWithColumns } from '../../../../test/floating-ui-tests/gridNavigationWithColumns';

import { mergeProps } from '../../../merge-props';
import { PopupTree, PopupTreeNode, usePopupNodeId } from '../tree/PopupTree';
import { useFloating } from '../../../../test/floating-ui-tests/useFloating';
import { useListNavigation } from './useListNavigation';
import type { UseListNavigationProps } from './useListNavigation';

async function settle() {
  for (let i = 0; i < 3; i += 1) {
    flush();
    // eslint-disable-next-line no-await-in-loop
    await Promise.resolve();
  }
  flush();
}

interface GridProps {
  orientation?: 'horizontal' | 'both';
  loopFocus?: boolean;
  rtl?: boolean;
  complex?: boolean;
}

function Grid(props: GridProps) {
  const [open, setOpen] = createSignal(false, { ownedWrite: true });
  const [activeIndex, setActiveIndex] = createSignal<number | null>(null, { ownedWrite: true });
  const listRef = createRef<Array<HTMLElement | null>>([]);
  const { refs, context } = useFloating({
    get open() {
      return open();
    },
    onOpenChange: setOpen,
  });
  const disabledIndices = props.complex
    ? [0, 1, 2, 3, 4, 5, 6, 9, 14, 23, 35]
    : [0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 45, 48];
  const items = Array.from({ length: props.complex ? 37 : 49 }, (_, index) => index);
  const columns = props.complex ? 7 : 5;
  const { getReferenceProps, getFloatingProps, getItemProps } = useTestInteractions([
    useClick(context.rootStore),
    useListNavigation(context.rootStore, {
      listRef,
      get activeIndex() {
        return activeIndex();
      },
      onNavigate: setActiveIndex,
      get orientation() {
        return props.orientation ?? 'horizontal';
      },
      get loopFocus() {
        return props.loopFocus;
      },
      get rtl() {
        return props.rtl;
      },
      openOnArrowKeyDown: false,
      disabledIndices,
      grid: gridNavigationWithColumns(columns),
    }),
    useDismiss(context.rootStore),
  ]);
  return (
    <>
      <button type="button" ref={refs.setReference} {...getReferenceProps()}>
        Reference
      </button>
      <Show when={open()}>
        <FloatingFocusManager store={context.rootStore}>
          <div
            role="menu"
            data-testid="floating"
            ref={refs.setFloating}
            style={{ display: 'grid', 'grid-template-columns': `repeat(${columns}, 100px)` }}
            {...getFloatingProps()}
          >
            <For each={items}>
              {(index) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={activeIndex() === index ? 'true' : 'false'}
                  tabindex={activeIndex() === index ? 0 : -1}
                  disabled={disabledIndices.includes(index)}
                  ref={(node) => {
                    listRef.current[index] = node;
                  }}
                  {...getItemProps()}
                >
                  Item {index}
                </button>
              )}
            </For>
          </div>
        </FloatingFocusManager>
      </Show>
    </>
  );
}

function EmojiPicker() {
  const [open, setOpen] = createSignal(false, { ownedWrite: true });
  const [search, setSearch] = createSignal('');
  const [activeIndex, setActiveIndex] = createSignal<number | null>(null, { ownedWrite: true });
  const listRef = createRef<Array<HTMLElement | null>>([]);
  const { refs, context } = useFloating({
    get open() {
      return open();
    },
    onOpenChange: setOpen,
  });
  const options = [
    'apple',
    'orange',
    'watermelon',
    'strawberry',
    'pear',
    'banana',
    'pineapple',
    'cherry',
    'peach',
  ];
  const filtered = createMemo(() => options.filter((name) => name.includes(search())));
  const { getReferenceProps, getFloatingProps } = useTestInteractions([
    useClick(context.rootStore),
    useDismiss(context.rootStore),
  ]);
  const nav = useListNavigation(context.rootStore, {
    listRef,
    get activeIndex() {
      return activeIndex();
    },
    onNavigate: setActiveIndex,
    orientation: 'horizontal',
    loopFocus: true,
    focusItemOnOpen: false,
    virtual: true,
    allowEscape: true,
    grid: gridNavigationWithColumns(3),
  });
  return (
    <>
      <button type="button" ref={refs.setReference} {...getReferenceProps()}>
        Choose emoji
      </button>
      <Show when={open()}>
        <FloatingFocusManager store={context.rootStore} modal={false}>
          <div ref={refs.setFloating} {...getFloatingProps(nav.floating)}>
            <input
              value={search()}
              onInput={(event) => {
                setActiveIndex(null);
                setSearch(event.currentTarget.value);
              }}
              {...nav.reference}
            />
            <div role="listbox">
              <For each={filtered()} keyed={false}>
                {(name, index) => {
                  let node: HTMLButtonElement;
                  onCleanup(() => {
                    if (listRef.current[index] === node) {
                      listRef.current[index] = null;
                    }
                  });
                  return (
                    <button
                      type="button"
                      role="option"
                      aria-selected="false"
                      tabindex={-1}
                      aria-label={name()}
                      disabled={name() === 'orange'}
                      data-active={activeIndex() === index ? '' : undefined}
                      ref={(element) => {
                        node = element;
                        listRef.current[index] = element;
                      }}
                      {...nav.item}
                    >
                      {name()}
                    </button>
                  );
                }}
              </For>
            </div>
          </div>
        </FloatingFocusManager>
      </Show>
      <span data-testid="emoji-picker-active-index" data-active-index={activeIndex() ?? ''} />
    </>
  );
}

function ListboxFocus() {
  const [activeIndex, setActiveIndex] = createSignal<number | null>(1, { ownedWrite: true });
  const [selectedIndex, setSelectedIndex] = createSignal<number | null>(null);
  const listRef = createRef<Array<HTMLElement | null>>([]);
  const { refs, context } = useFloating({ open: true });
  const nav = useListNavigation(context.rootStore, {
    listRef,
    get activeIndex() {
      return activeIndex();
    },
    get selectedIndex() {
      return selectedIndex();
    },
    onNavigate: setActiveIndex,
    focusItemOnHover: false,
  });
  return (
    <>
      <button type="button" data-testid="reference" onClick={() => setSelectedIndex(1)}>
        Select
      </button>
      <div role="listbox" ref={refs.setFloating} {...nav.floating}>
        <For each={['Apple', 'Blueberry', 'Watermelon', 'Banana']}>
          {(label, index) => (
            <button
              role="option"
              type="button"
              tabindex={activeIndex() === index() ? 0 : -1}
              aria-selected={selectedIndex() === index() ? 'true' : 'false'}
              ref={(node) => {
                listRef.current[index()] = node;
              }}
              {...nav.item}
            >
              {label}
            </button>
          )}
        </For>
      </div>
    </>
  );
}

interface MenuEntry {
  label: string;
  disabled?: boolean;
  children?: MenuEntry[];
  orientation?: UseListNavigationProps['orientation'];
  grid?: boolean;
}

function NestedMenu(props: { horizontal?: boolean }) {
  const entries: MenuEntry[] = [
    { label: 'Undo' },
    { label: 'Redo' },
    { label: 'Cut', disabled: true },
    {
      label: 'Copy as',
      children: [
        { label: 'Text' },
        { label: 'Video' },
        {
          label: 'Image',
          orientation: 'both',
          grid: true,
          children: ['.png', '.jpg', '.svg', '.gif'].map((label) => ({ label })),
        },
        { label: 'Audio' },
      ],
    },
    { label: 'Share', children: [{ label: 'Mail' }, { label: 'Instagram' }] },
  ];
  return (
    <PopupTree>
      <MenuLevel
        entry={{
          label: 'Edit',
          children: entries,
          orientation: props.horizontal ? 'horizontal' : 'vertical',
        }}
      />
    </PopupTree>
  );
}

function MenuLevel(props: {
  entry: MenuEntry;
  parentOrientation?: UseListNavigationProps['orientation'];
  triggerRef?: (node: HTMLElement) => void;
  itemProps?: Record<string, unknown>;
}) {
  const [open, setOpen] = createSignal(false, { ownedWrite: true });
  const [activeIndex, setActiveIndex] = createSignal<number | null>(null, { ownedWrite: true });
  const listRef = createRef<Array<HTMLElement | null>>([]);
  const nodeId = usePopupNodeId();
  const { refs, context } = useFloating({
    get nodeId() {
      return nodeId();
    },
    get open() {
      return open();
    },
    onOpenChange: setOpen,
  });
  const orientation = props.entry.orientation ?? 'vertical';
  const { getReferenceProps, getFloatingProps, getItemProps } = useTestInteractions([
    useClick(context.rootStore),
    useDismiss(context.rootStore),
    useListNavigation(context.rootStore, {
      listRef,
      get activeIndex() {
        return activeIndex();
      },
      onNavigate: setActiveIndex,
      nested: !!props.triggerRef,
      orientation,
      parentOrientation: props.parentOrientation,
      loopFocus: true,
      grid: props.entry.grid ? gridNavigationWithColumns(2) : null,
    }),
  ]);
  return (
    <PopupTreeNode id={nodeId()}>
      <button
        type="button"
        tabindex={props.triggerRef ? -1 : 0}
        ref={(el) => {
          props.triggerRef?.(el);
          refs.setReference(el);
        }}
        {...mergeProps(props.itemProps ?? {}, getReferenceProps())}
      >
        {props.entry.label}
      </button>
      <Show when={open()}>
        <FloatingPortal>
          <FloatingFocusManager
            store={context.rootStore}
            modal={false}
            initialFocus={!props.triggerRef}
            returnFocus={!props.triggerRef}
          >
            <div role="menu" ref={refs.setFloating} {...getFloatingProps()}>
              <For each={props.entry.children}>
                {(entry, index) => {
                  const register = (node: HTMLElement) => {
                    listRef.current[index()] = node;
                  };
                  if (entry.children) {
                    return (
                      <MenuLevel
                        entry={entry}
                        triggerRef={register}
                        parentOrientation={orientation}
                        itemProps={getItemProps()}
                      />
                    );
                  }
                  return (
                    <button
                      type="button"
                      tabindex={activeIndex() === index() ? 0 : -1}
                      disabled={entry.disabled}
                      ref={register}
                      {...getItemProps()}
                    >
                      {entry.label}
                    </button>
                  );
                }}
              </For>
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      </Show>
    </PopupTreeNode>
  );
}

function App(
  props: Omit<Partial<UseListNavigationProps>, 'listRef'> & {
    disableFirstItem?: boolean;
    hideFirstItem?: boolean;
    firstItemStyle?: JSX.CSSProperties;
  },
) {
  const [open, setOpen] = createSignal(false, { ownedWrite: true });
  const listRef = { current: [] as Array<HTMLElement | null> };
  const [activeIndex, setActiveIndex] = createSignal<null | number>(null, { ownedWrite: true });
  const { refs, context } = useFloating({
    get open() {
      return open();
    },
    onOpenChange: setOpen,
  });
  const nav = useListNavigation(context.rootStore, {
    listRef,
    get activeIndex() {
      return activeIndex();
    },
    onNavigate(index) {
      setActiveIndex(index);
      props.onNavigate?.(index, undefined);
    },
    get selectedIndex() {
      return props.selectedIndex;
    },
    get loopFocus() {
      return props.loopFocus;
    },
    get allowEscape() {
      return props.allowEscape;
    },
    get virtual() {
      return props.virtual;
    },
    get orientation() {
      return props.orientation;
    },
    get rtl() {
      return props.rtl;
    },
    get focusItemOnOpen() {
      return props.focusItemOnOpen;
    },
    get focusItemOnHover() {
      return props.focusItemOnHover;
    },
    get openOnArrowKeyDown() {
      return props.openOnArrowKeyDown;
    },
    get disabledIndices() {
      return props.disabledIndices;
    },
  });

  function isItemDisabled(index: number) {
    return Boolean(
      (props.disableFirstItem && index === 0) ||
      (typeof props.disabledIndices === 'function'
        ? props.disabledIndices(index)
        : props.disabledIndices?.includes(index)),
    );
  }

  function Menu() {
    onCleanup(() => {
      refs.setFloating(null);
      listRef.current = [];
    });
    return (
      // The real floating elements have `tabindex="-1"`; jsdom needs it for
      // `.focus()` on the container to take effect.
      <div role="menu" tabindex={-1} ref={refs.setFloating} {...(nav.floating ?? {})}>
        <ul role="listbox" id="test-listbox">
          <For each={['one', 'two', 'three']}>
            {(string, index) => (
              <li
                role="option"
                data-testid={`item-${index()}`}
                aria-selected={activeIndex() === index() ? 'true' : 'false'}
                style={
                  index() === 0 && props.hideFirstItem
                    ? { display: 'none' }
                    : index() === 0 && props.firstItemStyle
                }
                tabindex={-1}
                aria-disabled={isItemDisabled(index()) ? 'true' : undefined}
                ref={(node: HTMLElement) => {
                  listRef.current[index()] = node;
                }}
                {...(nav.item ?? {})}
              >
                {string}
              </li>
            )}
          </For>
        </ul>
      </div>
    );
  }

  return (
    <>
      <button
        ref={refs.setReference}
        {...mergeProps({ onClick: () => setOpen((value) => !value) }, nav.reference ?? {})}
      />
      <Show when={open()}>
        <Menu />
      </Show>
    </>
  );
}

function VirtualizedGridRows(props: {
  totalItems?: number;
  initialActiveIndex?: number;
  loopFocus?: boolean;
  disabledIndices?: UseListNavigationProps['disabledIndices'];
  hiddenIndices?: number[];
}) {
  const COLUMNS = 5;
  const VISIBLE_ROWS = 3;
  const totalItems = props.totalItems ?? 100;

  const [open, setOpen] = createSignal(true, { ownedWrite: true });
  const [activeIndex, setActiveIndex] = createSignal<number | null>(props.initialActiveIndex ?? 0, {
    ownedWrite: true,
  });
  const listRef = { current: [] as Array<HTMLElement | null> };
  listRef.current.length = totalItems;

  const { refs, context } = useFloating({
    get open() {
      return open();
    },
    onOpenChange: setOpen,
  });

  const nav = useListNavigation(context.rootStore, {
    listRef,
    get activeIndex() {
      return activeIndex();
    },
    onNavigate: (index) => setActiveIndex(index),
    virtual: true,
    get loopFocus() {
      return props.loopFocus ?? true;
    },
    orientation: 'horizontal',
    get disabledIndices() {
      return props.disabledIndices;
    },
    grid: gridNavigation,
  });

  return (
    <>
      <input
        data-testid="virtual-grid-reference"
        ref={refs.setReference}
        {...(nav.reference ?? {})}
      />
      <Show when={open()}>
        <div
          role="grid"
          data-testid="virtual-grid-floating"
          ref={refs.setFloating}
          {...(nav.floating ?? {})}
        >
          <For each={Array.from({ length: VISIBLE_ROWS }, (_row, rowIndex) => rowIndex)}>
            {(rowIndex) => (
              <div role="row">
                <For each={Array.from({ length: COLUMNS }, (_column, columnIndex) => columnIndex)}>
                  {(columnIndex) => {
                    const itemIndex = rowIndex * COLUMNS + columnIndex;
                    if (itemIndex >= totalItems) {
                      return null;
                    }

                    return (
                      <button
                        type="button"
                        role="gridcell"
                        style={
                          props.hiddenIndices?.includes(itemIndex) ? { display: 'none' } : undefined
                        }
                        data-active={activeIndex() === itemIndex ? '' : undefined}
                        ref={(node: HTMLElement) => {
                          listRef.current[itemIndex] = node;
                        }}
                        {...(nav.item ?? {})}
                      >
                        {itemIndex}
                      </button>
                    );
                  }}
                </For>
              </div>
            )}
          </For>
        </div>
      </Show>
      <span data-testid="virtual-grid-active-index" data-active-index={activeIndex() ?? ''} />
    </>
  );
}

describe('useListNavigation', () => {
  it('does not add role-dependent aria-orientation', async () => {
    render(() => <App orientation="horizontal" />);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowRight' });
    await waitFor(() => {
      expect(screen.getByTestId('item-0')).toHaveFocus();
    });

    expect(screen.getByRole('menu')).not.toHaveAttribute('aria-orientation');
  });

  it('opens on ArrowDown and focuses first item', async () => {
    render(() => <App />);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
    await settle();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('item-0')).toHaveFocus();
    });
  });

  it('opens on ArrowUp and focuses last item', async () => {
    render(() => <App />);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowUp' });
    await settle();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('item-2')).toHaveFocus();
    });
  });

  it('navigates down on ArrowDown', async () => {
    render(() => <App />);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
    await settle();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('item-0')).toHaveFocus();
    });

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
    await waitFor(() => {
      expect(screen.getByTestId('item-2')).toHaveFocus();
    });

    // Reached the end of the list.
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
    await waitFor(() => {
      expect(screen.getByTestId('item-2')).toHaveFocus();
    });
  });

  it('navigates up on ArrowUp', async () => {
    render(() => <App />);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowUp' });
    await settle();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('item-2')).toHaveFocus();
    });

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    await waitFor(() => {
      expect(screen.getByTestId('item-0')).toHaveFocus();
    });

    // Reached the end of the list.
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    await waitFor(() => {
      expect(screen.getByTestId('item-0')).toHaveFocus();
    });
  });

  it('skips disabled item on initial navigation', async () => {
    render(() => <App disableFirstItem loopFocus disabledIndices={[]} />);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
    await settle();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
    await waitFor(() => {
      expect(screen.getByTestId('item-2')).toHaveFocus();
    });

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    await waitFor(() => {
      expect(screen.getByTestId('item-0')).toHaveFocus();
    });
  });

  it('skips items hidden with CSS in navigation', async () => {
    render(() => <App hideFirstItem loopFocus disabledIndices={[]} />);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
    await settle();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    await waitFor(() => {
      expect(screen.getByTestId('item-2')).toHaveFocus();
    });
  });

  it('skips visibility:hidden items in navigation', async () => {
    render(() => <App firstItemStyle={{ visibility: 'hidden' }} loopFocus disabledIndices={[]} />);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
    await settle();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    await waitFor(() => {
      expect(screen.getByTestId('item-2')).toHaveFocus();
    });
  });

  it('resets indexRef to -1 upon close', async () => {
    const data = ['a', 'ab', 'abc', 'abcd'];

    function Autocomplete() {
      const [open, setOpen] = createSignal(false, { ownedWrite: true });
      const [inputValue, setInputValue] = createSignal('', { ownedWrite: true });
      const [activeIndex, setActiveIndex] = createSignal<number | null>(null, {
        ownedWrite: true,
      });

      const listRef = { current: [] as Array<HTMLElement | null> };

      const { context, refs } = useFloating({
        get open() {
          return open();
        },
        onOpenChange: setOpen,
      });

      const nav = useListNavigation(context.rootStore, {
        listRef,
        get activeIndex() {
          return activeIndex();
        },
        onNavigate: (index) => setActiveIndex(index),
        virtual: true,
        loopFocus: true,
      });

      function onInput(event: InputEvent) {
        const value = (event.currentTarget as HTMLInputElement).value;
        setInputValue(value);

        if (value) {
          setActiveIndex(null);
          setOpen(true);
        } else {
          setOpen(false);
        }
      }

      const items = createMemo(() =>
        data.filter((item) => item.toLowerCase().startsWith(inputValue().toLowerCase())),
      );

      function FloatingList() {
        onCleanup(() => {
          refs.setFloating(null);
          listRef.current = [];
        });
        return (
          <div data-testid="floating" ref={refs.setFloating} {...(nav.floating ?? {})}>
            <ul>
              <For each={items()}>
                {(item, index) => (
                  <li
                    ref={(node: HTMLElement) => {
                      listRef.current[index()] = node;
                    }}
                    {...(nav.item ?? {})}
                  >
                    {item}
                  </li>
                )}
              </For>
            </ul>
          </div>
        );
      }

      return (
        <>
          <input
            data-testid="reference"
            ref={refs.setReference}
            value={inputValue()}
            placeholder="Enter fruit"
            aria-autocomplete="list"
            {...mergeProps(
              {
                onInput,
                onKeyDown(event: KeyboardEvent) {
                  if (event.key === 'Escape') {
                    setOpen(false);
                  }
                },
              },
              nav.reference ?? {},
            )}
          />
          <Show when={open()}>
            <FloatingList />
          </Show>
          <div data-testid="active-index">{activeIndex()}</div>
        </>
      );
    }

    render(() => <Autocomplete />);

    screen.getByTestId('reference').focus();
    await userEvent.keyboard('a');
    await settle();

    expect(screen.getByTestId('floating')).toBeInTheDocument();
    expect(screen.getByTestId('active-index').textContent).toBe('');

    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    await settle();

    expect(screen.getByTestId('active-index').textContent).toBe('2');

    await userEvent.keyboard('{Escape}');
    await settle();

    expect(screen.getByTestId('active-index').textContent).toBe('');

    await userEvent.keyboard('{Backspace}');
    await userEvent.keyboard('a');
    await settle();

    expect(screen.getByTestId('floating')).toBeInTheDocument();
    expect(screen.getByTestId('active-index').textContent).toBe('');

    await userEvent.keyboard('{ArrowDown}');
    await settle();

    expect(screen.getByTestId('active-index').textContent).toBe('0');
  });

  describe('prop: loopFocus', () => {
    it('ArrowDown looping', async () => {
      render(() => <App loopFocus />);

      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      expect(screen.getByRole('menu')).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
      await waitFor(() => {
        expect(screen.getByTestId('item-2')).toHaveFocus();
      });

      // Reached the end of the list and loops.
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });
    });

    it('ArrowUp looping', async () => {
      render(() => <App loopFocus />);

      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowUp' });
      await settle();
      expect(screen.getByRole('menu')).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByTestId('item-2')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });

      // Reached the end of the list and loops.
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
      await waitFor(() => {
        expect(screen.getByTestId('item-2')).toHaveFocus();
      });
    });
  });

  describe('prop: orientation', () => {
    it('navigates down on ArrowRight', async () => {
      render(() => <App orientation="horizontal" />);

      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowRight' });
      await settle();
      expect(screen.getByRole('menu')).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
      await waitFor(() => {
        expect(screen.getByTestId('item-2')).toHaveFocus();
      });

      // Reached the end of the list.
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
      await waitFor(() => {
        expect(screen.getByTestId('item-2')).toHaveFocus();
      });
    });

    it('navigates up on ArrowLeft', async () => {
      render(() => <App orientation="horizontal" />);

      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowLeft' });
      await settle();
      expect(screen.getByRole('menu')).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByTestId('item-2')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowLeft' });
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowLeft' });
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });

      // Reached the end of the list.
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowLeft' });
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });
    });
  });

  describe('prop: rtl', () => {
    it('navigates down on ArrowLeft', async () => {
      render(() => <App rtl orientation="horizontal" />);

      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowLeft' });
      await settle();
      expect(screen.getByRole('menu')).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowLeft' });
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowLeft' });
      await waitFor(() => {
        expect(screen.getByTestId('item-2')).toHaveFocus();
      });

      // Reached the end of the list.
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowLeft' });
      await waitFor(() => {
        expect(screen.getByTestId('item-2')).toHaveFocus();
      });
    });

    it('navigates up on ArrowRight', async () => {
      render(() => <App rtl orientation="horizontal" />);

      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowRight' });
      await settle();
      expect(screen.getByRole('menu')).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByTestId('item-2')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });

      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });

      // Reached the end of the list.
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });
    });
  });

  describe('prop: focusItemOnOpen', () => {
    it('focuses the first item on click when true', async () => {
      render(() => <App focusItemOnOpen />);
      fireEvent.click(screen.getByRole('button'));
      await settle();
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });
    });

    it('does not focus the first item on click when false', async () => {
      render(() => <App focusItemOnOpen={false} />);
      fireEvent.click(screen.getByRole('button'));
      await settle();
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).not.toHaveFocus();
      });
    });
  });

  describe('prop: selectedIndex', () => {
    it('scrolls the selected item into view on open', async ({ onTestFinished }) => {
      const requestAnimationFrame = vi
        .spyOn(window, 'requestAnimationFrame')
        .mockImplementation(() => 0);
      const scrollIntoView = vi.fn();
      const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
      HTMLElement.prototype.scrollIntoView = scrollIntoView;

      onTestFinished(() => {
        requestAnimationFrame.mockRestore();
        HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
      });

      render(() => <App selectedIndex={0} />);
      fireEvent.click(screen.getByRole('button'));
      await settle();
      expect(requestAnimationFrame).toHaveBeenCalled();
      // Run the timer
      requestAnimationFrame.mock.calls.forEach((call) => call[0](0));
      expect(scrollIntoView).toHaveBeenCalled();
    });
  });

  describe('allowEscape + virtual', () => {
    it('when true', async () => {
      render(() => <App allowEscape virtual loopFocus />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      expect(screen.getByTestId('item-0').getAttribute('aria-selected')).toBe('true');
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowUp' });
      await settle();
      expect(screen.getByTestId('item-0').getAttribute('aria-selected')).toBe('false');
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      expect(screen.getByTestId('item-0').getAttribute('aria-selected')).toBe('true');
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      expect(screen.getByTestId('item-1').getAttribute('aria-selected')).toBe('true');
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      expect(screen.getByTestId('item-2').getAttribute('aria-selected')).toBe('true');
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      expect(screen.getByTestId('item-2').getAttribute('aria-selected')).toBe('false');
    });

    it('when false', async () => {
      render(() => <App allowEscape={false} virtual loopFocus />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      expect(screen.getByTestId('item-0').getAttribute('aria-selected')).toBe('true');
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      expect(screen.getByTestId('item-1').getAttribute('aria-selected')).toBe('true');
    });

    it('true - onNavigate is called with `null` when escaped', async () => {
      const spy = vi.fn();
      render(() => <App allowEscape virtual loopFocus onNavigate={spy} />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowUp' });
      await settle();
      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy.mock.calls.some((args) => args[0] === null)).toBe(true);
    });
  });

  describe('prop: openOnArrowKeyDown', () => {
    it('opens on ArrowDown when true', async () => {
      render(() => <App openOnArrowKeyDown />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      expect(screen.getByRole('menu')).toBeInTheDocument();
    });

    it('opens on ArrowUp when true', async () => {
      render(() => <App openOnArrowKeyDown />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowUp' });
      await settle();
      expect(screen.getByRole('menu')).toBeInTheDocument();
    });

    it('does not open on ArrowDown when false', async () => {
      render(() => <App openOnArrowKeyDown={false} />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    it('does not open on ArrowUp when false', async () => {
      render(() => <App openOnArrowKeyDown={false} />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowUp' });
      await settle();
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
  });

  describe('prop: disabledIndices', () => {
    it('indices are skipped in focus order', async () => {
      render(() => <App disabledIndices={[0]} />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
      await settle();
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });
    });
  });

  describe('prop: focusItemOnHover', () => {
    it('true - focuses item on hover and syncs the active index', async () => {
      const spy = vi.fn();
      render(() => <App onNavigate={spy} />);
      fireEvent.click(screen.getByRole('button'));
      await settle();
      fireEvent.mouseMove(screen.getByTestId('item-1'), { movementX: 10, movementY: 10 });
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });
      fireEvent.pointerLeave(screen.getByTestId('item-1'), { pointerType: 'mouse' });
      await settle();
      expect(screen.getByRole('menu')).toHaveFocus();
      expect(spy.mock.calls.some((args) => args[0] === 1)).toBe(true);
    });

    it('true - syncs an item on hover when activeIndex is null but selectedIndex matches', async () => {
      const spy = vi.fn();
      render(() => (
        <App focusItemOnOpen={false} selectedIndex={1} onNavigate={(index) => spy(index)} />
      ));

      fireEvent.click(screen.getByRole('button'));
      await settle();
      fireEvent.mouseMove(screen.getByTestId('item-1'), { movementX: 10, movementY: 10 });
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });
      expect(spy).toHaveBeenCalledWith(1);
    });

    it('false - does not focus item on hover and does not sync the active index', async () => {
      const spy = vi.fn();
      render(() => <App onNavigate={spy} focusItemOnOpen={false} focusItemOnHover={false} />);
      fireEvent.click(screen.getByRole('button'));
      await settle();
      fireEvent.mouseMove(screen.getByTestId('item-1'), { movementX: 10, movementY: 10 });
      await settle();
      expect(screen.getByTestId('item-1')).not.toHaveFocus();
      expect(spy).toHaveBeenCalledTimes(0);
    });

    it('clears the active item when the pointer leaves a clipped container while still within the item bounds', async () => {
      const spy = vi.fn();
      render(() => <App onNavigate={spy} />);

      fireEvent.click(screen.getByRole('button'));
      await settle();

      const menu = screen.getByRole('menu');
      const item = screen.getByTestId('item-1');

      menu.style.overflow = 'auto';
      menu.style.maxHeight = '40px';

      vi.spyOn(menu, 'getBoundingClientRect').mockReturnValue({
        x: 0,
        y: 0,
        top: 0,
        right: 100,
        bottom: 40,
        left: 0,
        width: 100,
        height: 40,
        toJSON() {
          return {};
        },
      } as DOMRect);

      vi.spyOn(item, 'getBoundingClientRect').mockReturnValue({
        x: 0,
        y: 0,
        top: 0,
        right: 100,
        bottom: 80,
        left: 0,
        width: 100,
        height: 80,
        toJSON() {
          return {};
        },
      } as DOMRect);

      fireEvent.mouseMove(item, { movementX: 10, movementY: 10 });

      await waitFor(() => {
        expect(item).toHaveFocus();
      });

      fireEvent.pointerLeave(item, {
        clientX: 50,
        clientY: 60,
        pointerType: 'mouse',
      });
      await settle();

      await waitFor(() => {
        expect(item).toHaveAttribute('aria-selected', 'false');
      });
      expect(spy.mock.calls.at(-1)?.[0]).toBe(null);
    });

    it.skipIf(isJSDOM)(
      'cancels pending item focus when the pointer leaves before focus lands',
      async () => {
        const frameCallbacks = new Map<number, FrameRequestCallback>();
        let frameId = 0;
        const requestAnimationFrameSpy = vi
          .spyOn(window, 'requestAnimationFrame')
          .mockImplementation((callback) => {
            frameId += 1;
            frameCallbacks.set(frameId, callback);
            return frameId;
          });
        const cancelAnimationFrameSpy = vi
          .spyOn(window, 'cancelAnimationFrame')
          .mockImplementation((id) => {
            frameCallbacks.delete(id);
          });
        const spy = vi.fn();

        try {
          render(() => <App focusItemOnOpen onNavigate={(index) => spy(index)} />);

          fireEvent.click(screen.getByRole('button'));
          await settle();
          await settle();

          const menu = screen.getByRole('menu');
          const item = screen.getByTestId('item-0');

          expect(item).toHaveAttribute('aria-selected', 'true');
          expect(item).not.toHaveFocus();

          fireEvent.pointerLeave(item, {
            pointerType: 'mouse',
            relatedTarget: document.body,
          });

          act(() => {
            const callbacks = Array.from(frameCallbacks.values());
            frameCallbacks.clear();
            callbacks.forEach((callback) => callback(performance.now()));
          });

          expect(item).not.toHaveFocus();
          expect(menu).not.toHaveFocus();
          await waitFor(() => {
            expect(item).toHaveAttribute('aria-selected', 'false');
          });
          expect(spy).toHaveBeenLastCalledWith(null);
        } finally {
          requestAnimationFrameSpy.mockRestore();
          cancelAnimationFrameSpy.mockRestore();
        }
      },
    );
  });

  describe('grid navigation (virtualized rows)', () => {
    it('wraps ArrowUp to the last row in the full list for virtualized rows', async () => {
      render(() => <VirtualizedGridRows />);

      screen.getByTestId('virtual-grid-reference').focus();
      await settle();

      await userEvent.keyboard('{ArrowUp}');

      await waitFor(() => {
        expect(screen.getByTestId('virtual-grid-active-index')).toHaveAttribute(
          'data-active-index',
          '95',
        );
      });
    });

    it('clamps ArrowUp to the last item in a partial last row for virtualized rows', async () => {
      render(() => <VirtualizedGridRows totalItems={98} initialActiveIndex={4} />);

      screen.getByTestId('virtual-grid-reference').focus();
      await settle();

      await userEvent.keyboard('{ArrowUp}');

      await waitFor(() => {
        expect(screen.getByTestId('virtual-grid-active-index')).toHaveAttribute(
          'data-active-index',
          '97',
        );
      });
    });

    it('clamps ArrowDown into a partial last row for virtualized rows', async () => {
      render(() => <VirtualizedGridRows totalItems={98} initialActiveIndex={93} />);

      screen.getByTestId('virtual-grid-reference').focus();
      await settle();

      await userEvent.keyboard('{ArrowDown}');

      await waitFor(() => {
        expect(screen.getByTestId('virtual-grid-active-index')).toHaveAttribute(
          'data-active-index',
          '97',
        );
      });
    });

    it('does not wrap ArrowUp when loopFocus is false for virtualized rows', async () => {
      render(() => (
        <VirtualizedGridRows totalItems={98} initialActiveIndex={4} loopFocus={false} />
      ));

      screen.getByTestId('virtual-grid-reference').focus();
      await settle();

      await userEvent.keyboard('{ArrowUp}');

      await waitFor(() => {
        expect(screen.getByTestId('virtual-grid-active-index')).toHaveAttribute(
          'data-active-index',
          '4',
        );
      });
    });

    it('still clamps ArrowDown into a partial last row when loopFocus is false', async () => {
      render(() => (
        <VirtualizedGridRows totalItems={98} initialActiveIndex={93} loopFocus={false} />
      ));

      screen.getByTestId('virtual-grid-reference').focus();
      await settle();

      await userEvent.keyboard('{ArrowDown}');

      await waitFor(() => {
        expect(screen.getByTestId('virtual-grid-active-index')).toHaveAttribute(
          'data-active-index',
          '97',
        );
      });
    });

    it('falls back left in a partial last row when the preferred candidate is disabled', async () => {
      render(() => (
        <VirtualizedGridRows totalItems={98} initialActiveIndex={93} disabledIndices={[97]} />
      ));

      screen.getByTestId('virtual-grid-reference').focus();
      await settle();

      await userEvent.keyboard('{ArrowDown}');

      await waitFor(() => {
        expect(screen.getByTestId('virtual-grid-active-index')).toHaveAttribute(
          'data-active-index',
          '96',
        );
      });
    });

    it('falls back left when the preferred candidate is hidden', async () => {
      render(() => <VirtualizedGridRows initialActiveIndex={9} hiddenIndices={[14]} />);

      screen.getByTestId('virtual-grid-reference').focus();
      await settle();

      await userEvent.keyboard('{ArrowDown}');

      await waitFor(() => {
        expect(screen.getByTestId('virtual-grid-active-index')).toHaveAttribute(
          'data-active-index',
          '13',
        );
      });
    });
  });

  describe('nested lists', () => {
    function ParentMenu() {
      const nodeId = usePopupNodeId();
      const [open, setOpen] = createSignal(false, { ownedWrite: true });
      const [activeIndex, setActiveIndex] = createSignal<null | number>(null, {
        ownedWrite: true,
      });
      const listRef = { current: [] as Array<HTMLElement | null> };
      const { refs, context } = useFloating({
        get open() {
          return open();
        },
        onOpenChange: setOpen,
        get nodeId() {
          return nodeId();
        },
      });
      const nav = useListNavigation(context.rootStore, {
        listRef,
        get activeIndex() {
          return activeIndex();
        },
        onNavigate: (index) => setActiveIndex(index),
      });

      function SubmenuItem(itemProps: { index: number }) {
        const subNodeId = usePopupNodeId();
        const [subOpen, setSubOpen] = createSignal(false, { ownedWrite: true });
        const [subActiveIndex, setSubActiveIndex] = createSignal<null | number>(null, {
          ownedWrite: true,
        });
        const subListRef = { current: [] as Array<HTMLElement | null> };
        const { refs: subRefs, context: subContext } = useFloating({
          get open() {
            return subOpen();
          },
          onOpenChange: setSubOpen,
          get nodeId() {
            return subNodeId();
          },
        });
        const subNav = useListNavigation(subContext.rootStore, {
          listRef: subListRef,
          get activeIndex() {
            return subActiveIndex();
          },
          onNavigate: (index) => setSubActiveIndex(index),
          nested: true,
        });

        function SubMenuList() {
          onCleanup(() => {
            subRefs.setFloating(null);
            subListRef.current = [];
          });
          return (
            <div role="menu" tabindex={-1} ref={subRefs.setFloating} {...(subNav.floating ?? {})}>
              <For each={['Text', 'Video', 'Image']}>
                {(label, index) => (
                  <button
                    tabindex={-1}
                    ref={(node: HTMLElement) => {
                      subListRef.current[index()] = node;
                    }}
                    {...(subNav.item ?? {})}
                  >
                    {label}
                  </button>
                )}
              </For>
            </div>
          );
        }

        return (
          <PopupTreeNode id={subNodeId()}>
            <button
              tabindex={-1}
              ref={(node: HTMLElement) => {
                listRef.current[itemProps.index] = node;
                subRefs.setReference(node);
              }}
              {...mergeProps(nav.item ?? {}, subNav.reference ?? {})}
            >
              Copy as
            </button>
            <Show when={subOpen()}>
              <SubMenuList />
            </Show>
          </PopupTreeNode>
        );
      }

      function MenuList() {
        onCleanup(() => {
          refs.setFloating(null);
          listRef.current = [];
        });
        return (
          <div
            role="menu"
            data-testid="parent-menu"
            tabindex={-1}
            ref={refs.setFloating}
            {...(nav.floating ?? {})}
          >
            <For each={['Undo', 'Redo']}>
              {(label, index) => (
                <button
                  tabindex={-1}
                  ref={(node: HTMLElement) => {
                    listRef.current[index()] = node;
                  }}
                  {...(nav.item ?? {})}
                >
                  {label}
                </button>
              )}
            </For>
            <SubmenuItem index={2} />
          </div>
        );
      }

      return (
        <PopupTreeNode id={nodeId()}>
          <button
            ref={refs.setReference}
            {...mergeProps({ onClick: () => setOpen((value) => !value) }, nav.reference ?? {})}
          >
            Edit
          </button>
          <Show when={open()}>
            <MenuList />
          </Show>
        </PopupTreeNode>
      );
    }

    function NestedMenuFixture() {
      return (
        <PopupTree>
          <ParentMenu />
        </PopupTree>
      );
    }

    it('opens a submenu with the cross-orientation open key and focuses its first item', async () => {
      render(() => <NestedMenuFixture />);

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      await settle();

      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(screen.getByText('Undo')).toHaveFocus();
      });

      await userEvent.keyboard('{ArrowDown}');
      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(screen.getByText('Copy as')).toHaveFocus();
      });

      await userEvent.keyboard('{ArrowRight}');
      await settle();

      await waitFor(() => {
        expect(screen.getByText('Text')).toHaveFocus();
      });
    });

    it('closes a submenu with the cross-orientation close key and refocuses its trigger item', async () => {
      render(() => <NestedMenuFixture />);

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      await settle();

      await userEvent.keyboard('{ArrowDown}');
      await userEvent.keyboard('{ArrowDown}');
      await userEvent.keyboard('{ArrowDown}');
      await userEvent.keyboard('{ArrowRight}');
      await settle();

      await waitFor(() => {
        expect(screen.getByText('Text')).toHaveFocus();
      });

      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(screen.getByText('Video')).toHaveFocus();
      });

      await userEvent.keyboard('{ArrowLeft}');
      await settle();

      expect(screen.queryByText('Text')).not.toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByText('Copy as')).toHaveFocus();
      });
    });
  });

  it('Home or End key press is ignored for typeable combobox reference', async () => {
    function ComboboxApp() {
      const [open, setOpen] = createSignal(false, { ownedWrite: true });
      const listRef = { current: [] as Array<HTMLElement | null> };
      const [activeIndex, setActiveIndex] = createSignal<null | number>(null, {
        ownedWrite: true,
      });
      const { refs, context } = useFloating({
        get open() {
          return open();
        },
        onOpenChange: setOpen,
      });
      const nav = useListNavigation(context.rootStore, {
        listRef,
        get activeIndex() {
          return activeIndex();
        },
        onNavigate: (index) => setActiveIndex(index),
      });

      function Menu() {
        onCleanup(() => {
          refs.setFloating(null);
          listRef.current = [];
        });
        return (
          <div role="menu" tabindex={-1} ref={refs.setFloating} {...(nav.floating ?? {})}>
            <ul role="listbox" id="test-listbox">
              <For each={['one', 'two', 'three']}>
                {(string, index) => (
                  <li
                    role="option"
                    data-testid={`item-${index()}`}
                    aria-selected={activeIndex() === index() ? 'true' : 'false'}
                    tabindex={-1}
                    ref={(node: HTMLElement) => {
                      listRef.current[index()] = node;
                    }}
                    {...(nav.item ?? {})}
                  >
                    {string}
                  </li>
                )}
              </For>
            </ul>
          </div>
        );
      }

      return (
        <>
          <input
            role="combobox"
            aria-expanded={open() ? 'true' : 'false'}
            aria-controls="test-listbox"
            ref={refs.setReference}
            {...(nav.reference ?? {})}
          />
          <Show when={open()}>
            <Menu />
          </Show>
        </>
      );
    }

    render(() => <ComboboxApp />);

    screen.getByRole('combobox').focus();
    await settle();

    await userEvent.keyboard('{ArrowDown}');

    await waitFor(() => {
      expect(screen.getByTestId('item-0')).toHaveFocus();
    });

    await userEvent.keyboard('{End}');
    await settle();

    expect(screen.getByTestId('item-0')).toHaveFocus();

    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Home}');

    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
  });

  describe('reference focus', () => {
    it('clears ordinary item focus when the open reference receives focus', async () => {
      render(() => <App />);
      const reference = screen.getByRole('button');

      fireEvent.keyDown(reference, { key: 'ArrowDown' });
      await waitFor(() => {
        expect(screen.getByTestId('item-0')).toHaveFocus();
      });

      await act(async () => {
        reference.focus();
      });

      expect(screen.getByTestId('item-0')).toHaveAttribute('aria-selected', 'false');
    });
  });

  describe('grid navigation', () => {
    it('ArrowDown focuses first item', async () => {
      render(() => <Grid />);

      fireEvent.click(screen.getByRole('button'));
      await settle();
      expect(screen.getByRole('menu')).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'ArrowDown' });
      await waitFor(() => {
        expect(screen.getAllByRole('option')[8]).toHaveFocus();
      });
    });

    it('focuses first non-disabled item in grid', async () => {
      render(() => <Grid />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      fireEvent.click(screen.getByRole('button'));
      await settle();
      await waitFor(() => {
        expect(screen.getAllByRole('option')[8]).toHaveFocus();
      });
    });

    it('focuses next item using ArrowRight key, skipping disabled items', async () => {
      render(() => <Grid />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      fireEvent.click(screen.getByRole('button'));
      await settle();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      expect(screen.getAllByRole('option')[9]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      expect(screen.getAllByRole('option')[11]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      expect(screen.getAllByRole('option')[14]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      expect(screen.getAllByRole('option')[16]).toHaveFocus();
      await settle();
    });

    it('focuses previous item using ArrowLeft key, skipping disabled items', async () => {
      render(() => <Grid />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      fireEvent.click(screen.getByRole('button'));
      await settle();

      act(() => screen.getAllByRole('option')[47].focus());

      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowLeft' });
      expect(screen.getAllByRole('option')[46]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowLeft' });
      expect(screen.getAllByRole('option')[44]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowLeft' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowLeft' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowLeft' });
      expect(screen.getAllByRole('option')[41]).toHaveFocus();
      await settle();
    });

    it('skips row and remains on same column when pressing ArrowDown', async () => {
      render(() => <Grid />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      fireEvent.click(screen.getByRole('button'));
      await settle();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      expect(screen.getAllByRole('option')[13]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      expect(screen.getAllByRole('option')[18]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      expect(screen.getAllByRole('option')[23]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      expect(screen.getAllByRole('option')[28]).toHaveFocus();
      await settle();
    });

    it('skips row and remains on same column when pressing ArrowUp', async () => {
      render(() => <Grid />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      fireEvent.click(screen.getByRole('button'));
      await settle();

      act(() => screen.getAllByRole('option')[47].focus());

      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      expect(screen.getAllByRole('option')[42]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      expect(screen.getAllByRole('option')[37]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      expect(screen.getAllByRole('option')[32]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      expect(screen.getAllByRole('option')[27]).toHaveFocus();
      await settle();
    });

    it('loops on the same column with ArrowDown', async () => {
      render(() => <Grid loopFocus />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      fireEvent.click(screen.getByRole('button'));
      await settle();

      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });

      expect(screen.getAllByRole('option')[8]).toHaveFocus();
      await settle();
    });

    it('loops on the same column with ArrowUp', async () => {
      render(() => <Grid loopFocus />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      fireEvent.click(screen.getByRole('button'));
      await settle();

      act(() => screen.getAllByRole('option')[43].focus());

      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowUp' });

      expect(screen.getAllByRole('option')[43]).toHaveFocus();
      await settle();
    });

    it('does not leave row with "both" orientation while looping', async () => {
      render(() => <Grid orientation="both" loopFocus />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      fireEvent.click(screen.getByRole('button'));
      await settle();

      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      expect(screen.getAllByRole('option')[9]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      expect(screen.getAllByRole('option')[8]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowLeft' });
      expect(screen.getAllByRole('option')[9]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowLeft' });
      expect(screen.getAllByRole('option')[8]).toHaveFocus();

      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowDown' });
      expect(screen.getAllByRole('option')[13]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      expect(screen.getAllByRole('option')[14]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      expect(screen.getAllByRole('option')[11]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowLeft' });
      expect(screen.getAllByRole('option')[14]).toHaveFocus();
      await settle();
    });

    it('looping works on last row', async () => {
      render(() => <Grid orientation="both" loopFocus />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      fireEvent.click(screen.getByRole('button'));
      await settle();

      act(() => screen.getAllByRole('option')[46].focus());

      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      expect(screen.getAllByRole('option')[47]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowRight' });
      expect(screen.getAllByRole('option')[46]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowLeft' });
      expect(screen.getAllByRole('option')[47]).toHaveFocus();
      fireEvent.keyDown(screen.getByTestId('floating'), { key: 'ArrowLeft' });
      expect(screen.getAllByRole('option')[46]).toHaveFocus();
      await settle();
    });
  });

  describe('grid navigation in a multi-column grid with disabled items', () => {
    it('focuses first non-disabled item in grid', async () => {
      render(() => <Grid complex />);
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      fireEvent.click(screen.getByRole('button'));
      await settle();
      await waitFor(() => {
        expect(screen.getAllByRole('option')[7]).toHaveFocus();
      });
    });

    describe.each([
      { rtl: false, arrowToStart: 'ArrowLeft', arrowToEnd: 'ArrowRight' },
      { rtl: true, arrowToStart: 'ArrowRight', arrowToEnd: 'ArrowLeft' },
    ])('with rtl $rtl', ({ rtl, arrowToStart, arrowToEnd }) => {
      it(`focuses next item using ${arrowToEnd} key, skipping disabled items`, async () => {
        render(() => <Grid complex rtl={rtl} />);
        fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
        fireEvent.click(screen.getByRole('button'));
        await settle();
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        expect(screen.getAllByRole('option')[8]).toHaveFocus();
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        expect(screen.getAllByRole('option')[10]).toHaveFocus();
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        expect(screen.getAllByRole('option')[13]).toHaveFocus();
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        expect(screen.getAllByRole('option')[15]).toHaveFocus();
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        expect(screen.getAllByRole('option')[20]).toHaveFocus();
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        expect(screen.getAllByRole('option')[24]).toHaveFocus();
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        expect(screen.getAllByRole('option')[34]).toHaveFocus();
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        expect(screen.getAllByRole('option')[36]).toHaveFocus();
        await settle();
      });

      it(`focuses previous item using ${arrowToStart} key, skipping disabled items`, async () => {
        render(() => <Grid complex rtl={rtl} />);
        fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
        fireEvent.click(screen.getByRole('button'));
        await settle();

        act(() => screen.getAllByRole('option')[36].focus());

        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        await waitFor(() => {
          expect(screen.getAllByRole('option')[34]).toHaveFocus();
        });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        await waitFor(() => {
          expect(screen.getAllByRole('option')[28]).toHaveFocus();
        });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        await waitFor(() => {
          expect(screen.getAllByRole('option')[20]).toHaveFocus();
        });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToStart });
        await waitFor(() => {
          expect(screen.getAllByRole('option')[7]).toHaveFocus();
        });
      });

      it('looping works on last row', async () => {
        render(() => <Grid complex rtl={rtl} orientation="both" loopFocus />);
        fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
        fireEvent.click(screen.getByRole('button'));
        await settle();

        act(() => screen.getAllByRole('option')[36].focus());

        fireEvent.keyDown(screen.getByTestId('floating'), { key: arrowToEnd });
        expect(screen.getAllByRole('option')[36]).toHaveFocus();
        await settle();
      });
    });
  });

  it('grid navigation with changing list items', async () => {
    render(() => <EmojiPicker />);

    fireEvent.click(screen.getByRole('button'));
    await settle();

    await settle();

    const input = screen.getByRole('textbox');
    const activeIndicator = screen.getByTestId('emoji-picker-active-index');
    await waitFor(() => {
      expect(input).toHaveFocus();
    });

    await userEvent.keyboard('appl');
    const initialActiveIndex = activeIndicator.getAttribute('data-active-index');
    await userEvent.keyboard('{ArrowDown}');

    await waitFor(() => {
      expect(activeIndicator.getAttribute('data-active-index')).not.toBe(initialActiveIndex);
    });

    await userEvent.keyboard('{ArrowDown}');

    await waitFor(() => {
      expect(activeIndicator.getAttribute('data-active-index')).not.toBe(initialActiveIndex);
    });

    expect(activeIndicator.getAttribute('data-active-index')).not.toBeNull();
  });

  it('grid navigation with disabled list items', async () => {
    const { unmount } = render(() => <EmojiPicker />);

    fireEvent.click(screen.getByRole('button'));
    await settle();

    await settle();

    const input = screen.getByRole('textbox');
    const activeIndicator = screen.getByTestId('emoji-picker-active-index');
    await waitFor(() => {
      expect(input).toHaveFocus();
    });

    await userEvent.keyboard('o');
    const initialActiveIndex = activeIndicator.getAttribute('data-active-index');
    await userEvent.keyboard('{ArrowDown}');

    expect(screen.getByLabelText('orange')).not.toHaveAttribute('data-active');
    await waitFor(() => {
      expect(activeIndicator.getAttribute('data-active-index')).not.toBe(initialActiveIndex);
    });

    await userEvent.keyboard('{ArrowDown}');

    await waitFor(() => {
      expect(activeIndicator.getAttribute('data-active-index')).not.toBe(initialActiveIndex);
    });

    expect(activeIndicator.getAttribute('data-active-index')).not.toBeNull();

    unmount();

    render(() => <EmojiPicker />);

    fireEvent.click(screen.getByRole('button'));
    await settle();

    await settle();

    const nextInput = screen.getByRole('textbox');
    const nextActiveIndicator = screen.getByTestId('emoji-picker-active-index');
    await waitFor(() => {
      expect(nextInput).toHaveFocus();
    });

    const nextInitialActiveIndex = nextActiveIndicator.getAttribute('data-active-index');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard('{ArrowUp}');

    await waitFor(() => {
      expect(nextActiveIndicator.getAttribute('data-active-index')).not.toBe(
        nextInitialActiveIndex,
      );
    });
    expect(screen.getByLabelText('cherry')).toHaveAttribute('data-active');
  });

  it('selectedIndex changing does not steal focus', async () => {
    render(() => <ListboxFocus />);

    // TODO: This feels like a bug. It's the animation frame callback from `enqueueFocus` sometimes
    // kicking in after the click instead before, which causes flakeyness in this test as the wrong
    // element will be focused.
    await waitFor(() => {
      expect(document.activeElement).toHaveRole('option');
    });

    await userEvent.click(screen.getByTestId('reference'));

    await waitFor(() => {
      expect(screen.getByTestId('reference')).toHaveFocus();
    });
  });

  // In JSDOM it will not focus the first item, but will in the browser
  it.skipIf(!isJSDOM)('focus management in nested lists', async () => {
    render(() => <NestedMenu />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowRight}');

    expect(screen.getByText('Text')).toHaveFocus();
  });

  // In JSDOM it will not focus the first item, but will in the browser
  it.skipIf(!isJSDOM)('keyboard navigation in nested menus lists', async () => {
    render(() => <NestedMenu />);

    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await settle();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowRight}'); // opens first submenu
    await settle();

    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{ArrowRight}'); // opens second submenu
    await settle();

    expect(screen.getByText('.png')).toHaveFocus();

    // it navigation with orientation = 'both'
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByText('.jpg')).toHaveFocus();

    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByText('.gif')).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByText('.svg')).toHaveFocus();

    await userEvent.keyboard('{ArrowUp}');
    expect(screen.getByText('.png')).toHaveFocus();

    // escape closes the submenu
    await userEvent.keyboard('{Escape}');
    expect(screen.getByText('Image')).toHaveFocus();
  });

  // In JSDOM it will not focus the first item, but will in the browser
  it.skipIf(!isJSDOM)(
    'keyboard navigation in nested menus with different orientation',
    async () => {
      render(() => <NestedMenu horizontal />);

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      await settle();
      await userEvent.keyboard('{ArrowRight}');
      await userEvent.keyboard('{ArrowRight}');
      await userEvent.keyboard('{ArrowRight}');
      await userEvent.keyboard('{ArrowDown}'); // opens the Copy as submenu
      await settle();

      await userEvent.keyboard('{ArrowRight}');
      await userEvent.keyboard('{ArrowDown}'); // opens the Share submenu
      await settle();

      expect(screen.getByText('Mail')).toHaveFocus();

      await userEvent.keyboard('{ArrowLeft}');
      expect(screen.getByText('Copy as')).toHaveFocus();
    },
  );
});
