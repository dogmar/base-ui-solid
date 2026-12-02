/* eslint-disable react/jsx-fragments */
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

// The filterable `Menu.List` tests live with the filtering feature, which is not ported to the
// Solid package yet; only the plain-menu behavior is covered here.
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
});
