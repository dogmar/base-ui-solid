/* eslint-disable react/jsx-fragments */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Menu } from '..';
import { DirectionProvider } from '../../direction-provider';
import { useMenuRootContext } from './MenuRootContext';
import type { MenuStore } from '../store/MenuStore';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function Popup(props: Menu.Portal.Props): JSX.Element {
  return (
    <Menu.Portal keepMounted={props.keepMounted}>
      <Menu.Positioner anchor={document.body}>
        <Menu.Popup>{props.children}</Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

function Submenu(
  props: Menu.SubmenuRoot.Props & { label: string; openOnHover?: boolean },
): JSX.Element {
  return (
    <Menu.SubmenuRoot
      defaultOpen={props.defaultOpen}
      onOpenChange={props.onOpenChange}
      onOpenChangeComplete={props.onOpenChangeComplete}
    >
      <Menu.SubmenuTrigger openOnHover={props.openOnHover ?? false} delay={0}>
        {props.label}
      </Menu.SubmenuTrigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>{props.children}</Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.SubmenuRoot>
  );
}

describe('<Menu.Root /> without a trigger', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  async function focusItem(name: string) {
    const item = await screen.findByRole('menuitem', { name });
    item.focus();
    await flushMicrotasks();
    return item;
  }

  describe.each(['ltr', 'rtl'] as const)('%s', (direction) => {
    it.each([false, true])(
      'keeps nested Escape and focus local, keepMounted=%s',
      async (keepMounted) => {
        const changed = vi.fn();
        const user = userEvent.setup();
        render(() => (
          <DirectionProvider direction={direction}>
            <Menu.Root defaultOpen modal={false} onOpenChange={changed}>
              <Popup keepMounted={keepMounted}>
                <Submenu label="More">
                  <Menu.Item>Leaf</Menu.Item>
                </Submenu>
              </Popup>
            </Menu.Root>
          </DirectionProvider>
        ));
        await flushMicrotasks();

        const more = await focusItem('More');
        const root = screen.getByRole('menu');
        const openKey = direction === 'rtl' ? '{ArrowLeft}' : '{ArrowRight}';
        await user.keyboard(openKey);
        await flushMicrotasks();
        await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Leaf' })).toHaveFocus());
        expect(changed).not.toHaveBeenCalled();
        expect(root).toHaveAttribute('data-open');

        await user.keyboard('{Escape}');
        await flushMicrotasks();
        await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'Leaf' })).toBeNull());
        expect(more).toHaveFocus();
        expect(changed).not.toHaveBeenCalled();
        await user.keyboard('{Escape}');
        await flushMicrotasks();
        await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
        expect(changed).toHaveBeenCalledExactlyOnceWith(
          false,
          expect.objectContaining({ reason: 'escape-key' }),
        );
        expect(root.isConnected).toBe(keepMounted);
      },
    );
  });

  it.each([false, true])(
    'supports an external anchor across reopen, keepMounted=%s',
    async (keepMounted) => {
      const changed = vi.fn();
      const user = userEvent.setup();
      function Demo() {
        const [anchor, setAnchor] = createSignal<HTMLButtonElement | null>(null, {
          ownedWrite: true,
        });
        return (
          <>
            <button
              type="button"
              onClick={(event: MouseEvent) =>
                setAnchor(event.currentTarget as HTMLButtonElement)
              }
            >
              Open
            </button>
            <Menu.Root
              open={Boolean(anchor())}
              onOpenChange={(open, details) => {
                changed(open, details.reason);
                if (!open) {
                  setAnchor(null);
                }
              }}
            >
              <Menu.Portal keepMounted={keepMounted}>
                <Menu.Positioner anchor={anchor()}>
                  <Menu.Popup>
                    <Submenu label="More">
                      <Menu.Item>Nested</Menu.Item>
                    </Submenu>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </>
        );
      }
      render(() => <Demo />);
      await flushMicrotasks();
      const anchor = screen.getByRole('button', { name: 'Open' });

      async function openAndSelect() {
        await user.click(anchor);
        await flushMicrotasks();
        await focusItem('More');
        await user.keyboard('{ArrowRight}');
        await flushMicrotasks();
        const nested = await screen.findByRole('menuitem', { name: 'Nested' });
        await waitFor(() => expect(nested).toHaveFocus());
        expect(changed).not.toHaveBeenCalled();
        await user.click(nested);
        await flushMicrotasks();
        await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
        expect(changed).toHaveBeenCalledExactlyOnceWith(false, 'item-press');
        changed.mockClear();
      }
      await openAndSelect();
      await openAndSelect();
    },
  );

  it.each(['click', 'hover'] as const)(
    'closes a sibling submenu without closing the root on %s',
    async (method) => {
      const changed = vi.fn();
      const firstChanged = vi.fn();
      const user = userEvent.setup();
      render(() => (
        <Menu.Root defaultOpen modal={false} onOpenChange={changed}>
          <Popup>
            <Submenu label="First" onOpenChange={firstChanged} openOnHover={method === 'hover'}>
              <Menu.Item>First item</Menu.Item>
            </Submenu>
            <Submenu label="Second" openOnHover={method === 'hover'}>
              <Menu.Item>Second item</Menu.Item>
            </Submenu>
          </Popup>
        </Menu.Root>
      ));
      await flushMicrotasks();
      await user[method](await focusItem('First'));
      await flushMicrotasks();
      await screen.findByRole('menuitem', { name: 'First item' });
      firstChanged.mockClear();
      await user[method](screen.getByRole('menuitem', { name: 'Second' }));
      await flushMicrotasks();
      await screen.findByRole('menuitem', { name: 'Second item' });
      await waitFor(() =>
        expect(screen.queryByRole('menuitem', { name: 'First item' })).toBeNull(),
      );
      expect(firstChanged).toHaveBeenCalledExactlyOnceWith(
        false,
        expect.objectContaining({
          reason: expect.stringMatching(
            method === 'hover' ? /^(trigger-hover|sibling-open)$/ : /^sibling-open$/,
          ),
        }),
      );
      expect(changed).not.toHaveBeenCalled();
    },
  );

  it('keeps an initially open submenu attached to the root', async () => {
    const changed = vi.fn();
    const completed = vi.fn();
    render(() => (
      <Menu.Root defaultOpen modal={false} onOpenChange={changed}>
        <Popup>
          <Submenu label="More" defaultOpen onOpenChangeComplete={completed}>
            <Menu.Item>Nested</Menu.Item>
          </Submenu>
        </Popup>
      </Menu.Root>
    ));
    await flushMicrotasks();
    await waitFor(() => expect(completed).toHaveBeenCalledWith(true));
    expect(screen.getAllByRole('menu')).toHaveLength(2);
    expect(changed).not.toHaveBeenCalled();
  });

  it.each([
    { name: 'from the start', initialTrigger: true },
    { name: 'later', initialTrigger: false },
  ])(
    'keeps one tree node for the menu when a real trigger renders $name',
    async ({ initialTrigger }) => {
      const changed = vi.fn();
      const user = userEvent.setup();
      let menuStore: MenuStore<unknown> | undefined;
      function CaptureStore() {
        menuStore = useMenuRootContext().store;
        return null;
      }
      function Demo() {
        const [hasTrigger, setHasTrigger] = createSignal(initialTrigger, { ownedWrite: true });
        return (
          <Menu.Root defaultOpen modal={false} onOpenChange={changed}>
            <CaptureStore />
            <Show when={hasTrigger()}>
              <Menu.Trigger>Options</Menu.Trigger>
            </Show>
            <Popup>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger
                  openOnHover={false}
                  onKeyDown={(event: KeyboardEvent) => {
                    if (event.key === 'F2') {
                      setHasTrigger(true);
                    }
                  }}
                >
                  More
                </Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Nested</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Popup>
          </Menu.Root>
        );
      }
      render(() => <Demo />);
      await flushMicrotasks();
      await focusItem('More');
      await user.keyboard('{F2}');
      await flushMicrotasks();
      const trigger = screen.getByRole('button', { name: 'Options' });
      await user.keyboard('{ArrowRight}');
      await flushMicrotasks();
      await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Nested' })).toHaveFocus());
      expect(changed).not.toHaveBeenCalled();
      const tree = menuStore!.select('popupTree');
      const menuNodeId = menuStore!.select('popupNodeId');
      expect(tree.nodes.filter((node) => node.id === menuNodeId)).toHaveLength(1);
      expect(tree.nodes.some((node) => node.parentId === menuNodeId)).toBe(true);
      await user.keyboard('{Escape}');
      await flushMicrotasks();
      await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'Nested' })).toBeNull());
      // eslint-disable-next-line no-console
      console.log('[debug before escape2]', {
        anchor: (menuStore!.select('anchorElement') as HTMLElement | null)?.textContent,
        activeTriggerId: menuStore!.state.activeTriggerId,
        activeTriggerEl: (menuStore!.state.activeTriggerElement as HTMLElement | null)?.textContent,
        openedWithoutTrigger: menuStore!.state.openedWithoutTrigger,
        active: (document.activeElement as HTMLElement | null)?.textContent,
      });
      await user.keyboard('{Escape}');
      await flushMicrotasks();
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
      // eslint-disable-next-line no-console
      console.log('[debug after escape2]', {
        active: (document.activeElement as HTMLElement | null)?.tagName,
      });
      await waitFor(() => expect(trigger).toHaveFocus());
    },
  );
});
