import { createRenderer , act , describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { createSignal, flush } from 'solid-js';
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

// The filterable `Menu.List` behavior is covered by `filter-root/MenuFilterRoot.test.tsx`; only the
// plain-menu behavior is covered here.
describe('<Menu.List /> in a plain menu', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  function PlainMenu(props: {
    orientation?: Menu.Root.Props['orientation'];
    listId?: string | (() => string | undefined);
  }) {
    const listId = () => (typeof props.listId === 'function' ? props.listId() : props.listId);
    return (
      <Menu.Root orientation={props.orientation}>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <div>Header</div>
              <Menu.List data-testid="list" id={listId()}>
                <Menu.Item data-testid="item-1">Rename</Menu.Item>
                <Menu.Item data-testid="item-2">Delete</Menu.Item>
              </Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    );
  }

  it('takes the menu role and label from the popup', async () => {
    const user = userEvent.setup();
    render(() => <PlainMenu />);
    const trigger = screen.getByRole('button', { name: 'Actions' });

    await user.click(trigger);
    await flushMicrotasks();

    const list = await screen.findByTestId('list');
    expect(list).toHaveAttribute('role', 'menu');
    expect(list).toHaveAttribute('aria-labelledby', trigger.id);
    expect(screen.getByTestId('popup')).toHaveAttribute('role', 'presentation');
    expect(screen.getByTestId('popup')).not.toHaveAttribute('aria-labelledby');
    expect(trigger).toHaveAttribute('aria-controls', list.id);
  });

  it('updates the trigger when the open list changes its id', async () => {
    const user = userEvent.setup();
    const [listId, setListId] = createSignal<string | undefined>('old-list');
    render(() => <PlainMenu listId={listId} />);
    const trigger = screen.getByRole('button', { name: 'Actions' });

    await user.click(trigger);
    await flushMicrotasks();
    await screen.findByTestId('list');
    expect(trigger).toHaveAttribute('aria-controls', 'old-list');

    setListId('new-list');
    await flushMicrotasks();
    await waitFor(() => {
      expect(trigger).toHaveAttribute('aria-controls', 'new-list');
    });
  });

  it('renders the orientation on the list', async () => {
    const user = userEvent.setup();
    render(() => <PlainMenu orientation="horizontal" />);

    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await flushMicrotasks();

    const list = await screen.findByTestId('list');
    expect(list).toHaveAttribute('aria-orientation', 'horizontal');
    expect(screen.getByTestId('popup')).not.toHaveAttribute('aria-orientation');
  });

  it('navigates the items with the keyboard', async () => {
    const user = userEvent.setup();
    render(() => <PlainMenu />);
    const trigger = screen.getByRole('button', { name: 'Actions' });

    trigger.focus();
    await flushMicrotasks();
    await user.keyboard('[Enter]');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });

    await user.keyboard('[ArrowDown]');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.getByTestId('item-2')).toHaveFocus();
    });
  });

  it('focuses the list rather than the presentational popup on a pointer open', async () => {
    const user = userEvent.setup();
    render(() => <PlainMenu />);
    const trigger = screen.getByRole('button', { name: 'Actions' });

    fireEvent.mouseDown(trigger, { detail: 1 });
    fireEvent.click(trigger, { detail: 1 });
    await flushMicrotasks();

    const list = await screen.findByTestId('list');
    await waitFor(() => {
      expect(list).toHaveFocus();
    });

    await user.keyboard('[ArrowDown]');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
  });

  it('does not point an inactive trigger at the list', async () => {
    const user = userEvent.setup();
    function TwoTriggers() {
      const handle = Menu.createHandle();
      return (
        <>
          <Menu.Trigger handle={handle}>First</Menu.Trigger>
          <Menu.Trigger handle={handle}>Second</Menu.Trigger>
          <Menu.Root handle={handle}>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.List data-testid="list">
                    <Menu.Item>Rename</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </>
      );
    }

    render(() => <TwoTriggers />);
    await flushMicrotasks();
    const first = screen.getByRole('button', { name: 'First' });
    const second = screen.getByRole('button', { name: 'Second' });

    await user.click(first);
    await flushMicrotasks();

    const list = await screen.findByTestId('list');
    expect(first).toHaveAttribute('aria-controls', list.id);
    expect(second).not.toHaveAttribute('aria-controls');
  });

  it('enters the list from the end with ArrowUp after a pointer open without looping', async () => {
    const user = userEvent.setup();
    render(() => (
      <Menu.Root loopFocus={false}>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.List data-testid="list">
                <Menu.Item>Rename</Menu.Item>
                <Menu.Item>Duplicate</Menu.Item>
                <Menu.Item>Delete</Menu.Item>
              </Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await flushMicrotasks();
    const list = await screen.findByTestId('list');
    await waitFor(() => {
      expect(list).toHaveFocus();
    });

    await user.keyboard('[ArrowUp]');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();
    });
  });

  describeConformance(
    (props) => <Menu.List {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render: (node) =>
        render(() => (
          <Menu.Root open>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>{node()}</Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        )),
    }),
  );

  const { render: renderUpstream } = createRenderer();
  it('replays keys from an item that holds real focus and activates on Enter', async () => {
    const onClick = vi.fn();
    const { user } = await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item>Rename</Menu.Item>
                  <Menu.Item onClick={onClick}>Delete</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    const input = screen.getByRole('searchbox', { name: 'Filter actions' });
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    await user.keyboard('[ArrowDown]');
    const rename = screen.getByRole('menuitem', { name: 'Rename' });
    const del = screen.getByRole('menuitem', { name: 'Delete' });
    expect(input).toHaveAttribute('aria-activedescendant', rename.id);

    // A screen reader following `aria-activedescendant` moves real focus onto the item.
    await act(async () => {
      rename.focus();
    });
    await user.keyboard('[ArrowDown]');

    await waitFor(() => {
      expect(input).toHaveAttribute('aria-activedescendant', del.id);
    });
    expect(input).toHaveFocus();

    await act(async () => {
      del.focus();
    });
    await user.keyboard('[Enter]');

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue('');
  });

  it('clears the highlight when focus returns to the input from an item', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item>Rename</Menu.Item>
                  <Menu.Item>Delete</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    const input = screen.getByRole('searchbox', { name: 'Filter actions' });
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    await user.keyboard('[ArrowDown]');
    const rename = screen.getByRole('menuitem', { name: 'Rename' });
    expect(input).toHaveAttribute('aria-activedescendant', rename.id);

    // A screen reader parks real focus on the item, then the user moves back to the input.
    await act(async () => {
      rename.focus();
    });
    await act(async () => {
      input.focus();
    });

    expect(input).not.toHaveAttribute('aria-activedescendant');
    expect(rename).not.toHaveAttribute('data-highlighted');
  });

  it('keeps the highlight when focus returns to the input with autoHighlight="always"', async () => {
    await renderUpstream(() => (
      <Menu.FilterProvider autoHighlight="always">
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item>Rename</Menu.Item>
                  <Menu.Item>Delete</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    const input = screen.getByRole('searchbox', { name: 'Filter actions' });
    const rename = screen.getByRole('menuitem', { name: 'Rename' });
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-activedescendant', rename.id);
    });

    await act(async () => {
      rename.focus();
    });
    await act(async () => {
      input.focus();
    });

    expect(input).toHaveAttribute('aria-activedescendant', rename.id);
  });

  it('keeps virtual focus on the input without making the list tabbable', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root open>
          <Menu.Trigger>Fruit</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter fruit" />
                <Menu.List data-testid="list">
                  <Menu.Item>Apple</Menu.Item>
                  <Menu.Item>Banana</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    const input = screen.getByRole('searchbox', { name: 'Filter fruit' });
    const list = screen.getByTestId('list');
    const apple = screen.getByRole('menuitem', { name: 'Apple' });

    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    expect(list).not.toHaveAttribute('aria-hidden');
    expect(list).toHaveAttribute('tabindex', '-1');
    expect(apple).toHaveAttribute('tabindex', '-1');
    expect(apple).not.toHaveAttribute('aria-expanded');

    await user.keyboard('[ArrowDown]');
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-activedescendant', apple.id);
    });
    expect(input).toHaveFocus();
  });
});
