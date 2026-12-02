import { createRenderer , isJSDOM , act } from '#test-utils';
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
  children?: JSX.Element | undefined;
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
  

    describe('prop: autoHighlight', () => {
      it('automatically highlights the first match after the user types', async () => {
        const { user } = await renderUpstream(() => (
          <Menu.FilterProvider autoHighlight>
            <Menu.Root defaultOpen>
              <Menu.Trigger>Actions</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input aria-label="Filter actions" />
                    <Menu.List>
                      <Menu.Item>Rename</Menu.Item>
                      <Menu.Item>Duplicate</Menu.Item>
                      <Menu.Item>Delete</Menu.Item>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
        ));

        const input = screen.getByRole('searchbox', { name: 'Filter actions' });
        expect(input).not.toHaveAttribute('aria-activedescendant');

        await user.type(input, 'd');

        const duplicate = screen.getByRole('menuitem', { name: 'Duplicate' });
        await waitFor(() => {
          expect(duplicate).toHaveAttribute('data-highlighted');
        });
        expect(input).toHaveAttribute('aria-activedescendant', duplicate.id);

        await user.type(input, 'el');

        const deleteItem = screen.getByRole('menuitem', { name: 'Delete' });
        await waitFor(() => {
          expect(deleteItem).toHaveAttribute('data-highlighted');
        });
        expect(input).toHaveAttribute('aria-activedescendant', deleteItem.id);
      });
    

      it('always highlights the first item when autoHighlight is "always"', async () => {
        await renderUpstream(() => (
          <Menu.FilterProvider autoHighlight="always">
            <Menu.Root open>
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
          expect(rename).toHaveAttribute('data-highlighted');
        });
        expect(input).toHaveAttribute('aria-activedescendant', rename.id);
      });
    

      it.each([true, 'always'] as const)(
        'keeps a highlight when typing does not change the trimmed query with autoHighlight=%s',
        async (autoHighlight) => {
          const { user } = await renderUpstream(() => (
            <Menu.FilterProvider autoHighlight={autoHighlight}>
              <Menu.Root open>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Input aria-label="Filter actions" />
                      <Menu.List>
                        <Menu.Item>Google Calendar</Menu.Item>
                        <Menu.Item>Google Chrome</Menu.Item>
                      </Menu.List>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.Root>
            </Menu.FilterProvider>
          ));

          const input = screen.getByRole('searchbox', { name: 'Filter actions' });
          await user.type(input, 'Google');

          const firstItem = screen.getByRole('menuitem', { name: 'Google Calendar' });
          await waitFor(() => {
            expect(firstItem).toHaveAttribute('data-highlighted');
          });

          await user.type(input, ' ');

          await waitFor(() => {
            expect(firstItem).toHaveAttribute('data-highlighted');
          });
          expect(input).toHaveAttribute('aria-activedescendant', firstItem.id);
        },
      );
    

      it.each([true, 'always'] as const)(
        'does not allow arrow navigation to escape when autoHighlight is %s',
        async (autoHighlight) => {
          const { user } = await renderUpstream(() => (
            <Menu.FilterProvider autoHighlight={autoHighlight}>
              <Menu.Root open>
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
          if (autoHighlight === true) {
            await user.type(input, 'e');
          } else {
            await act(async () => {
              input.focus();
            });
          }

          const firstItem = screen.getByRole('menuitem', { name: 'Rename' });
          await waitFor(() => {
            expect(firstItem).toHaveAttribute('data-highlighted');
          });

          await user.keyboard('[ArrowUp]');

          const lastItem = screen.getByRole('menuitem', { name: 'Delete' });
          await waitFor(() => {
            expect(lastItem).toHaveAttribute('data-highlighted');
          });
          expect(input).toHaveAttribute('aria-activedescendant', lastItem.id);

          await user.keyboard('[ArrowDown]');

          await waitFor(() => {
            expect(firstItem).toHaveAttribute('data-highlighted');
          });
          expect(input).toHaveAttribute('aria-activedescendant', firstItem.id);
        },
      );
    

      it('clears the automatic highlight when a typed query is cleared', async () => {
        const { user } = await renderUpstream(() => (
          <Menu.FilterProvider autoHighlight>
            <Menu.Root open>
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
        await user.type(input, 'del');
        await waitFor(() => {
          expect(input).toHaveAttribute('aria-activedescendant');
        });

        await user.clear(input);

        await waitFor(() => {
          expect(input).not.toHaveAttribute('aria-activedescendant');
        });
        expect(screen.getByRole('menuitem', { name: 'Rename' })).not.toHaveAttribute(
          'data-highlighted',
        );
      });
    

      it('clears a navigated highlight when Clear is pressed', async () => {
        const { user } = await renderUpstream(() => (
          <Menu.FilterProvider autoHighlight>
            <Menu.Root open>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input aria-label="Filter actions" />
                    <Menu.Clear aria-label="Clear filter" />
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
        await user.type(input, 'e');
        await user.keyboard('[ArrowDown]');
        const deleteItem = screen.getByRole('menuitem', { name: 'Delete' });
        await waitFor(() => {
          expect(deleteItem).toHaveAttribute('data-highlighted');
        });

        await user.click(screen.getByLabelText('Clear filter'));

        await waitFor(() => {
          expect(input).not.toHaveAttribute('aria-activedescendant');
        });
        expect(deleteItem).not.toHaveAttribute('data-highlighted');
      });
    

      it('restores the first item when an always-highlighted query is cleared', async () => {
        const { user } = await renderUpstream(() => (
          <Menu.FilterProvider autoHighlight="always">
            <Menu.Root open>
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
        await user.type(input, 'del');
        const deleteItem = screen.getByRole('menuitem', { name: 'Delete' });
        await waitFor(() => {
          expect(deleteItem).toHaveAttribute('data-highlighted');
        });

        await user.clear(input);

        const rename = screen.getByRole('menuitem', { name: 'Rename' });
        await waitFor(() => {
          expect(rename).toHaveAttribute('data-highlighted');
        });
        expect(input).toHaveAttribute('aria-activedescendant', rename.id);
      });
    

      it('clears the highlight when no items match', async () => {
        const { user } = await renderUpstream(() => (
          <Menu.FilterProvider autoHighlight>
            <Menu.Root open>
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
        await user.type(input, 'missing');

        await waitFor(() => {
          expect(input).not.toHaveAttribute('aria-activedescendant');
        });
        expect(screen.queryAllByRole('menuitem')).toHaveLength(0);
      });
    

      it('continues keyboard navigation from the automatic highlight and activates it', async () => {
        const onDelete = vi.fn();
        const { user } = await renderUpstream(() => (
          <Menu.FilterProvider autoHighlight>
            <Menu.Root open>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input aria-label="Filter actions" />
                    <Menu.List>
                      <Menu.Item>Duplicate</Menu.Item>
                      <Menu.Item onClick={onDelete}>Delete</Menu.Item>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
        ));

        const input = screen.getByRole('searchbox', { name: 'Filter actions' });
        await user.type(input, 'd');
        await waitFor(() => {
          expect(screen.getByRole('menuitem', { name: 'Duplicate' })).toHaveAttribute(
            'data-highlighted',
          );
        });

        await user.keyboard('[ArrowDown][Enter]');

        expect(onDelete).toHaveBeenCalledTimes(1);
      });
    

      it('preserves a pointer highlight when autoHighlight is "always"', async () => {
        const { user } = await renderUpstream(() => (
          <Menu.FilterProvider autoHighlight="always">
            <Menu.Root open>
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

        const deleteItem = screen.getByRole('menuitem', { name: 'Delete' });
        await user.hover(deleteItem);

        await waitFor(() => {
          expect(deleteItem).toHaveAttribute('data-highlighted');
        });

        await user.unhover(deleteItem);

        expect(deleteItem).toHaveAttribute('data-highlighted');
      });
    

      it('supports persistent always highlighting inside a filterable submenu', async () => {
        const { user } = await renderUpstream(() => (
          <Menu.Root open>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.FilterProvider autoHighlight="always">
                    <Menu.SubmenuRoot defaultOpen>
                      <Menu.SubmenuTrigger>Move to</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Input aria-label="Filter destinations" />
                            <Menu.List>
                              <Menu.Item>Documents</Menu.Item>
                              <Menu.Item>Downloads</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));

        const input = screen.getByRole('searchbox', { name: 'Filter destinations' });
        const firstItem = screen.getByRole('menuitem', { name: 'Documents' });
        await waitFor(() => {
          expect(firstItem).toHaveAttribute('data-highlighted');
        });
        expect(input).toHaveAttribute('aria-activedescendant', firstItem.id);

        await act(async () => {
          input.focus();
        });
        await user.keyboard('[ArrowUp]');

        const lastItem = screen.getByRole('menuitem', { name: 'Downloads' });
        await waitFor(() => {
          expect(lastItem).toHaveAttribute('data-highlighted');
        });
        expect(input).toHaveAttribute('aria-activedescendant', lastItem.id);
      });
    
});
  

    
  

    
  

    
  

    
  

    
  

    
  

    
  

    
  

    
  

    
  

    it('moves focus past the menu when tabbing from the input', async () => {
      const { user } = await renderUpstream(() => (
        <div>
          <Menu.FilterProvider>
            <Menu.Root defaultOpen modal={false}>
              <Menu.Trigger>Actions</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input aria-label="Filter actions" />
                    <Menu.List style={{ height: '1px', overflow: 'auto' }}>
                      <Menu.Item style={{ height: '10px' }}>Rename</Menu.Item>
                      <Menu.Item style={{ height: '10px' }}>Duplicate</Menu.Item>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
          <input data-testid="after" />
        </div>
      ));

      const input = screen.getByRole<HTMLInputElement>('searchbox', {
        name: 'Filter actions',
      });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });

      if (isJSDOM) {
        await user.tab();
      } else {
        const { userEvent: browserUser } = await import('vitest/browser');
        await act(async () => {
          await browserUser.keyboard('[Tab]');
        });
      }

      await waitFor(() => {
        expect(screen.getByTestId('after')).toHaveFocus();
      });
    });
  

    it('uses the configured locale for default matching', async () => {
      await renderUpstream(() => (
        <Menu.FilterProvider defaultValue="ı" locale="tr">
          <Menu.Root open>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Istanbul</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      await waitFor(() => {
        expect(screen.getByRole('menuitem', { name: 'Istanbul' })).toBeVisible();
      });
    });
  

    it('keeps Home and End as caret keys until an item is highlighted', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider defaultValue="rename">
          <Menu.Root open>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Rename</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole<HTMLInputElement>('searchbox', {
        name: 'Filter actions',
      });
      await user.click(input);
      input.setSelectionRange(3, 3);

      await user.keyboard('[Home]');
      expect(input.selectionStart).toBe(0);
      expect(input).not.toHaveAttribute('aria-activedescendant');

      await user.keyboard('[End]');
      expect(input.selectionStart).toBe(input.value.length);
      expect(input).not.toHaveAttribute('aria-activedescendant');
    });
  

    it('keeps Home and End as caret keys while the input is empty', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root open>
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
      await user.click(input);

      await user.keyboard('[End]');
      expect(input).not.toHaveAttribute('aria-activedescendant');

      await user.keyboard('[Home]');
      expect(input).not.toHaveAttribute('aria-activedescendant');
    });
  

    it('keeps the caret keys while a query is highlighted automatically', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider autoHighlight>
          <Menu.Root open>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Rename</Menu.Item>
                    <Menu.Item>Remove</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Filter actions' });
      await user.click(input);
      await user.keyboard('rem');
      const remove = screen.getByRole('menuitem', { name: 'Remove' });
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-activedescendant', remove.id);
      });

      await user.keyboard('[ArrowLeft]');
      expect(input.selectionStart).toBe(2);
      await user.keyboard('[Home]');
      expect(input.selectionStart).toBe(0);
      await user.keyboard('[ArrowRight]');
      expect(input.selectionStart).toBe(1);
      expect(input).toHaveAttribute('aria-activedescendant', remove.id);
    });
  

    it('keeps the caret keys after navigating to an item while the query is not empty', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root open>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Rename</Menu.Item>
                    <Menu.Item>Remove</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Filter actions' });
      await user.click(input);
      await user.keyboard('re[ArrowDown]');
      const rename = screen.getByRole('menuitem', { name: 'Rename' });
      expect(input).toHaveAttribute('aria-activedescendant', rename.id);

      await user.keyboard('[ArrowLeft]');
      expect(input.selectionStart).toBe(1);
      await user.keyboard('[End]');
      expect(input.selectionStart).toBe(2);
      expect(input).toHaveAttribute('aria-activedescendant', rename.id);
    });
  

    it('uses Home and End for list navigation after an item is highlighted', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root open>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Rename</Menu.Item>
                    <Menu.Item>Duplicate</Menu.Item>
                    <Menu.Item>Delete</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      const items = screen.getAllByRole('menuitem');
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('[ArrowDown][ArrowDown]');

      await user.keyboard('[Home]');
      expect(input).toHaveAttribute('aria-activedescendant', items[0]?.id);

      await user.keyboard('[End]');
      expect(input).toHaveAttribute('aria-activedescendant', items[2]?.id);
    });
  

    it('closes a filterable submenu and moves focus to the next element when tabbing forward', async () => {
      const { user } = await renderUpstream(() => (
        <div>
          <input />
          <Menu.FilterProvider>
            <Menu.Root defaultOpen modal={false}>
              <Menu.Trigger>Actions</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input aria-label="Filter actions" />
                    <Menu.List>
                      <Menu.FilterProvider>
                        <Menu.SubmenuRoot>
                          <Menu.SubmenuTrigger>Share</Menu.SubmenuTrigger>
                          <Menu.Portal>
                            <Menu.Positioner>
                              <Menu.Popup>
                                <Menu.Input aria-label="Filter sharing options" />
                                <Menu.List>
                                  <Menu.Item>Email</Menu.Item>
                                </Menu.List>
                              </Menu.Popup>
                            </Menu.Positioner>
                          </Menu.Portal>
                        </Menu.SubmenuRoot>
                      </Menu.FilterProvider>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
          <input data-testid="after" />
        </div>
      ));

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });

      await user.keyboard('[ArrowDown][ArrowRight]');

      const submenuInput = await screen.findByRole('searchbox', { name: 'Filter sharing options' });
      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });

      await user.tab();

      await waitFor(() => {
        expect(screen.getByTestId('after')).toHaveFocus();
      });
      await waitFor(() => {
        expect(screen.queryByRole('searchbox', { name: 'Filter actions' })).toBe(null);
      });
    });
  

    it('closes a pointer-opened filterable submenu and moves focus forward when tabbing', async ({
      onTestFinished,
    }) => {
      // Exit transitions keep the closing popups mounted while focus relocates.
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;
      onTestFinished(() => {
        globalThis.BASE_UI_ANIMATIONS_DISABLED = true;
      });

      const { user } = await renderUpstream(() => (
        <div>
          <style>{`
            .filter-popup { transition: opacity 50ms; opacity: 1; }
            .filter-popup[data-ending-style] { opacity: 0; }
          `}</style>
          <input />
          <Menu.FilterProvider>
            <Menu.Root modal={false}>
              <Menu.Trigger>Actions</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup className="filter-popup">
                    <Menu.Input aria-label="Filter actions" />
                    <Menu.List>
                      <Menu.FilterProvider>
                        <Menu.SubmenuRoot>
                          <Menu.SubmenuTrigger openOnHover={false}>Share</Menu.SubmenuTrigger>
                          <Menu.Portal>
                            <Menu.Positioner>
                              <Menu.Popup className="filter-popup">
                                <Menu.Input aria-label="Filter sharing options" />
                                <Menu.List>
                                  <Menu.Item>Email</Menu.Item>
                                </Menu.List>
                              </Menu.Popup>
                            </Menu.Positioner>
                          </Menu.Portal>
                        </Menu.SubmenuRoot>
                      </Menu.FilterProvider>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
          <input data-testid="after" />
        </div>
      ));

      await user.click(screen.getByRole('button', { name: 'Actions' }));

      const submenuTrigger = await screen.findByRole('menuitem', { name: 'Share' });
      await user.click(submenuTrigger);

      const submenuInput = await screen.findByRole('searchbox', { name: 'Filter sharing options' });
      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });

      await user.tab();

      await waitFor(() => {
        expect(screen.getByTestId('after')).toHaveFocus();
      });
      await waitFor(() => {
        expect(screen.queryByRole('searchbox', { name: 'Filter actions' })).toBe(null);
      });
    });
  

    it('focuses a click-opened filterable submenu input so typing filters the submenu', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger openOnHover={false}>Share</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Filter sharing options" />
                              <Menu.List>
                                <Menu.Item>Email</Menu.Item>
                                <Menu.Item>Link</Menu.Item>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                    <Menu.Item>Delete</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      await user.click(screen.getByRole('button', { name: 'Actions' }));

      const submenuTrigger = await screen.findByRole('menuitem', { name: 'Share' });
      await user.click(submenuTrigger);

      const submenuInput = await screen.findByRole('searchbox', { name: 'Filter sharing options' });
      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });

      await user.keyboard('em');

      expect(submenuInput).toHaveValue('em');
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Link' })).toBe(null);
      });
      expect(screen.getByRole('menuitem', { name: 'Email' })).toBeVisible();
      // The parent list did not filter: its own items are all still present.
      expect(screen.getByRole('menuitem', { name: 'Share' })).toBeVisible();
      expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
    });
  

    it('leaves the uncontrolled query and visible items unchanged when a change is canceled', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider
          defaultValue="app"
          onValueChange={(_, eventDetails) => eventDetails.cancel()}
        >
          <Menu.Root open>
            <Menu.Trigger>Fruit</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter fruit" />
                  <Menu.Clear aria-label="Clear filter" />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                    <Menu.Item>Banana</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = await screen.findByRole('searchbox', { name: 'Filter fruit' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      await user.keyboard('[ArrowDown]');
      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'Apple' }).id,
        );
      });

      expect(input).toHaveValue('app');
      expect(screen.getByRole('menuitem', { name: 'Apple' })).toBeVisible();
      expect(screen.queryByRole('menuitem', { name: 'Banana' })).toBe(null);

      // Typing is rejected.
      await user.type(input, 'x', { skipClick: true });

      expect(input).toHaveValue('app');
      expect(screen.getByRole('menuitem', { name: 'Apple' })).toBeVisible();
      expect(screen.queryByRole('menuitem', { name: 'Banana' })).toBe(null);
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('menuitem', { name: 'Apple' }).id,
      );

      // Clearing is rejected.
      await user.click(screen.getByLabelText('Clear filter'));

      expect(input).toHaveValue('app');
      expect(screen.getByRole('menuitem', { name: 'Apple' })).toBeVisible();
      expect(screen.queryByRole('menuitem', { name: 'Banana' })).toBe(null);
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('menuitem', { name: 'Apple' }).id,
      );
    });
  

    it('uses the id from a custom trigger render element for popup labelling', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root>
            <Menu.Trigger render="button" id="custom-trigger">
              Fruit
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter fruit" />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      await user.click(screen.getByRole('button', { name: 'Fruit' }));

      expect(await screen.findByRole('dialog')).toHaveAttribute(
        'aria-labelledby',
        'custom-trigger',
      );
      expect(screen.getByRole('menu')).toHaveAttribute('aria-labelledby', 'custom-trigger');
    });
  

    it('opens a virtually focused submenu with the keyboard', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger>Move to folder</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Filter folders" />
                              <Menu.List>
                                <Menu.Item>Documents</Menu.Item>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                    <Menu.Item>Delete</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });

      await user.keyboard('[ArrowDown]');

      const submenuTrigger = screen.getByRole('menuitem', { name: 'Move to folder' });
      expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);

      await user.keyboard('[ArrowRight]');

      const submenuInput = await screen.findByRole('searchbox', { name: 'Filter folders' });
      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });
      expect(submenuInput).not.toHaveAttribute('data-highlighted');
      expect(submenuInput).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('menuitem', { name: 'Documents' }).id,
      );
      expect(parentInput).not.toHaveAttribute('aria-activedescendant');

      await user.keyboard('[ArrowLeft]');

      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });
      expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);

      await user.keyboard('[ArrowDown]');

      const nextItem = screen.getByRole('menuitem', { name: 'Delete' });
      expect(parentInput).toHaveAttribute('aria-activedescendant', nextItem.id);
    });
  

    it.each([false, true])(
      'keeps cross-axis keys as caret keys while the submenu query is not empty (autoHighlight: %s)',
      async (autoHighlight) => {
        const { user } = await renderUpstream(() => (
          <Menu.FilterProvider>
            <Menu.Root defaultOpen>
              <Menu.Trigger>Actions</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input aria-label="Filter actions" />
                    <Menu.List>
                      <Menu.FilterProvider autoHighlight={autoHighlight}>
                        <Menu.SubmenuRoot>
                          <Menu.SubmenuTrigger>Move to folder</Menu.SubmenuTrigger>
                          <Menu.Portal>
                            <Menu.Positioner>
                              <Menu.Popup>
                                <Menu.Input aria-label="Filter folders" />
                                <Menu.List>
                                  <Menu.Item>Documents</Menu.Item>
                                </Menu.List>
                              </Menu.Popup>
                            </Menu.Positioner>
                          </Menu.Portal>
                        </Menu.SubmenuRoot>
                      </Menu.FilterProvider>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
        ));

        const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
        await waitFor(() => {
          expect(parentInput).toHaveFocus();
        });

        await user.keyboard('[ArrowDown][ArrowRight]');

        const submenuInput = await screen.findByRole<HTMLInputElement>('searchbox', {
          name: 'Filter folders',
        });
        await waitFor(() => {
          expect(submenuInput).toHaveFocus();
        });

        await user.keyboard('doc');
        expect(submenuInput).toHaveValue('doc');

        // Editing the query must not leave the submenu; the caret moves instead.
        await user.keyboard('[ArrowLeft]');

        expect(submenuInput).toHaveFocus();
        expect(submenuInput.selectionStart).toBe(2);
        expect(submenuInput).toHaveValue('doc');
      },
    );
  

    it('returns virtual focus to the parent input on Escape and resumes filtering', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger>Move to folder</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Filter folders" />
                              <Menu.List>
                                <Menu.Item>Documents</Menu.Item>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                    <Menu.Item>Rename</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });

      await user.keyboard('[ArrowDown][ArrowRight]');

      const submenuInput = await screen.findByRole('searchbox', { name: 'Filter folders' });
      fireEvent.mouseMove(submenuInput);
      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });

      await user.keyboard('[Escape]');

      const submenuTrigger = screen.getByRole('menuitem', { name: 'Move to folder' });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });
      expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);

      await user.type(parentInput, 'ren');

      expect(parentInput).toHaveValue('ren');
      expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
      expect(screen.queryByRole('menuitem', { name: 'Move to folder' })).toBe(null);
    });
  

    it('opens a submenu from a filterable submenu input', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger>Move to folder</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Filter folders" />
                              <Menu.List>
                                <Menu.SubmenuRoot>
                                  <Menu.SubmenuTrigger>More folders</Menu.SubmenuTrigger>
                                  <Menu.Portal>
                                    <Menu.Positioner>
                                      <Menu.Popup>
                                        <Menu.Item>Archive</Menu.Item>
                                      </Menu.Popup>
                                    </Menu.Positioner>
                                  </Menu.Portal>
                                </Menu.SubmenuRoot>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });

      await user.keyboard('[ArrowDown][ArrowRight]');

      const submenuTrigger = screen.getByRole('menuitem', { name: 'Move to folder' });
      const submenuInput = await screen.findByRole('searchbox', { name: 'Filter folders' });
      fireEvent.mouseMove(submenuInput);
      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });

      const nestedTrigger = screen.getByRole('menuitem', { name: 'More folders' });
      expect(submenuInput).toHaveAttribute('aria-activedescendant', nestedTrigger.id);

      await user.keyboard('[ArrowRight]');

      const nestedItem = await screen.findByRole('menuitem', { name: 'Archive' });
      await waitFor(() => {
        expect(nestedItem).toHaveFocus();
      });

      await user.keyboard('[ArrowLeft]');

      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });
      await waitFor(() => {
        expect(submenuInput).toHaveAttribute('aria-activedescendant', nestedTrigger.id);
      });

      await user.keyboard('[ArrowLeft]');

      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });
      await waitFor(() => {
        expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);
      });
    });
  

    it('opens a virtually focused submenu with Enter from the input', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger>Share</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Filter sharing options" />
                              <Menu.List>
                                <Menu.Item>Email</Menu.Item>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                    <Menu.Item>Delete</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      const submenuTrigger = screen.getByRole('menuitem', { name: 'Share' });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });
      await user.keyboard('[ArrowDown]');
      await waitFor(() => {
        expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);
      });

      await user.keyboard('[Enter]');

      const submenuInput = screen.getByRole('searchbox', { name: 'Filter sharing options' });
      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });
      expect(parentInput).not.toHaveAttribute('aria-activedescendant');

      await user.keyboard('[ArrowLeft]');

      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });
      expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);

      await user.keyboard('[ArrowDown]');

      const nextItem = screen.getByRole('menuitem', { name: 'Delete' });
      expect(parentInput).toHaveAttribute('aria-activedescendant', nextItem.id);
    });
  

    it('does not reopen a stale submenu with a cross-axis key', async () => {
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
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger>Share</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Filter sharing options" />
                              <Menu.List>
                                <Menu.Item>Email</Menu.Item>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger>Export</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Filter export options" />
                              <Menu.List>
                                <Menu.Item>PDF</Menu.Item>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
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

      await user.keyboard('[ArrowDown][ArrowDown][ArrowRight]');
      await waitFor(() => {
        expect(screen.getByRole('searchbox', { name: 'Filter sharing options' })).toHaveFocus();
      });

      await user.keyboard('[Escape]');
      const shareTrigger = screen.getByRole('menuitem', { name: 'Share' });
      await waitFor(() => {
        expect(input).toHaveFocus();
      });
      expect(input).toHaveAttribute('aria-activedescendant', shareTrigger.id);

      await user.keyboard('[ArrowUp]');
      const item = screen.getByRole('menuitem', { name: 'Rename' });
      expect(input).toHaveFocus();
      expect(input).toHaveAttribute('aria-activedescendant', item.id);

      await user.keyboard('[ArrowRight]');
      expect(screen.queryByRole('searchbox', { name: 'Filter sharing options' })).toBe(null);

      await user.keyboard('[ArrowDown][ArrowDown][ArrowRight]');
      expect(screen.queryByRole('searchbox', { name: 'Filter sharing options' })).toBe(null);
      await waitFor(() => {
        expect(screen.getByRole('searchbox', { name: 'Filter export options' })).toHaveFocus();
      });
    });
  

    it.skipIf(isJSDOM)(
      'moves focus into the submenu input once the pointer enters it',
      async () => {
        const { user } = await renderUpstream(() => (
          <Menu.FilterProvider>
            <Menu.Root defaultOpen>
              <Menu.Trigger>Actions</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input aria-label="Filter actions" />
                    <Menu.List>
                      <Menu.FilterProvider>
                        <Menu.SubmenuRoot>
                          <Menu.SubmenuTrigger delay={0}>Move to folder</Menu.SubmenuTrigger>
                          <Menu.Portal>
                            <Menu.Positioner>
                              <Menu.Popup>
                                <Menu.Input aria-label="Filter folders" />
                                <Menu.List>
                                  <Menu.Item>Documents</Menu.Item>
                                </Menu.List>
                              </Menu.Popup>
                            </Menu.Positioner>
                          </Menu.Portal>
                        </Menu.SubmenuRoot>
                      </Menu.FilterProvider>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
        ));

        const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
        await waitFor(() => {
          expect(parentInput).toHaveFocus();
        });
        await user.keyboard('[ArrowDown]');
        const submenuTrigger = screen.getByRole('menuitem', { name: 'Move to folder' });
        await user.hover(submenuTrigger);

        // Hovering only opens the submenu; the parent input keeps focus until the pointer enters.
        const submenuInput = await screen.findByRole('searchbox', { name: 'Filter folders' });
        expect(parentInput).toHaveFocus();

        fireEvent.mouseMove(submenuInput);
        await waitFor(() => {
          expect(submenuInput).toHaveFocus();
        });
        expect(submenuInput).toHaveAttribute('data-highlighted');
        expect(submenuInput).not.toHaveAttribute('aria-activedescendant');
        // The parent keeps the trigger highlighted as the submenu's origin.
        expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);
      },
    );
  

    it('closes a hover-opened submenu from a virtually focused parent', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger delay={0}>Move to folder</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Filter folders" />
                              <Menu.List>
                                <Menu.Item>Documents</Menu.Item>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });
      await user.keyboard('[ArrowDown]');
      const submenuTrigger = screen.getByRole('menuitem', { name: 'Move to folder' });
      await user.hover(submenuTrigger);

      const submenuInput = await screen.findByRole('searchbox', { name: 'Filter folders' });
      fireEvent.mouseMove(submenuInput);
      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });
      expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);

      await user.keyboard('[ArrowLeft]');

      await waitFor(() => {
        expect(screen.queryByRole('searchbox', { name: 'Filter folders' })).toBe(null);
      });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });
      expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);
    });
  

    it('filters items and selects the active item while focus remains on the input', async () => {
      const onClick = vi.fn();
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root>
            <Menu.Trigger>Fruit</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter fruit" />
                  <Menu.List data-testid="list">
                    <Menu.Item>Apple</Menu.Item>
                    <Menu.Item onClick={onClick} closeOnClick={false}>
                      Banana
                    </Menu.Item>
                  </Menu.List>
                  <Menu.Empty>No fruit found</Menu.Empty>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const trigger = screen.getByRole('button', { name: 'Fruit' });
      await user.click(trigger);

      const popup = await screen.findByRole('dialog');
      const list = screen.getByTestId('list');
      const input = screen.getByRole('searchbox', { name: 'Filter fruit' });

      expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
      expect(popup).toContainElement(list);

      await waitFor(() => {
        expect(input).toHaveFocus();
      });

      const firstItem = screen.getByText('Apple');
      expect(firstItem).not.toHaveAttribute('data-highlighted');
      expect(input).not.toHaveAttribute('aria-activedescendant');

      await waitFor(() => {
        expect(screen.getByText('Apple')).toHaveAttribute('tabindex', '-1');
      });
      await waitFor(() => {
        expect(screen.getByText('Banana')).toHaveAttribute('tabindex', '-1');
      });

      await user.type(input, 'ban');

      expect(screen.queryByRole('menuitem', { name: 'Apple' })).toBe(null);
      expect(screen.getByText('Banana')).toBeVisible();

      if (isJSDOM) {
        Object.defineProperty(list, 'scrollTo', {
          configurable: true,
          value: vi.fn(),
        });
      }

      await user.keyboard('{ArrowDown}');

      expect(input).toHaveFocus();
      const activeItem = screen.getByRole('menuitem', { name: 'Banana' });
      expect(activeItem).toHaveAttribute('data-highlighted', '');
      expect(activeItem).toHaveAttribute('tabindex', '-1');
      expect(input).toHaveAttribute('aria-activedescendant', activeItem.id);
      expect(popup).not.toHaveAttribute('aria-activedescendant');

      await user.keyboard('{Enter}');

      expect(onClick).toHaveBeenCalledTimes(1);
    });
  

    it('does not activate the highlighted item when Enter commits an IME composition', async () => {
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
                    <Menu.Item onClick={onClick}>Rename</Menu.Item>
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
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('menuitem', { name: 'Rename' }).id,
      );

      fireEvent.keyDown(input, { key: 'Enter', keyCode: 229, which: 229 });

      expect(onClick).not.toHaveBeenCalled();
    });
  

    it('disables filter controls when the root is disabled', async () => {
      await renderUpstream(() => (
        <Menu.FilterProvider defaultValue="a">
          <Menu.Root open disabled>
            <Menu.Trigger>Fruit</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter fruit" />
                  <Menu.Clear aria-label="Clear filter" />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      expect(screen.getByRole('searchbox', { name: 'Filter fruit' })).toBeDisabled();
      expect(screen.getByLabelText('Clear filter')).toBeDisabled();
    });
  

    it('filters a non-filterable submenu trigger from a filterable parent', async () => {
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
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger>Move to folder</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Item>Documents</Menu.Item>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      await user.type(input, 'rename');
      await user.keyboard('[ArrowDown]');

      expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
      expect(screen.queryByRole('menuitem', { name: 'Move to folder' })).toBe(null);
    });
  

    it('keeps a submenu trigger visible when the query matches its label', async () => {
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
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger>Move to folder</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Item>Documents</Menu.Item>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      await user.type(input, 'move');

      expect(screen.queryByRole('menuitem', { name: 'Rename' })).toBe(null);
      expect(screen.getByRole('menuitem', { name: 'Move to folder' })).toBeVisible();
    });
  

    it('matches a submenu trigger on its label', async () => {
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
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger label="Move to directory">
                          Move to folder
                        </Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Item>Documents</Menu.Item>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      await user.type(input, 'directory');

      expect(screen.queryByRole('menuitem', { name: 'Rename' })).toBe(null);
      expect(screen.getByRole('menuitem', { name: 'Move to folder' })).toBeVisible();
    });
  

    it('filters a Menu.SubmenuTrigger used inside a plain submenu root', async () => {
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
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger>Move to folder</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Item>Documents</Menu.Item>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      await user.type(input, 'rename');

      expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
      expect(screen.queryByRole('menuitem', { name: 'Move to folder' })).toBe(null);

      await user.clear(input);
      await user.type(input, 'move');

      expect(screen.queryByRole('menuitem', { name: 'Rename' })).toBe(null);
      expect(screen.getByRole('menuitem', { name: 'Move to folder' })).toBeVisible();
    });
  

    it('keeps plain menu items and submenu triggers out of the tab order in a filterable list', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Plain item</Menu.Item>
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger delay={0}>More folders</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.Item>Archive</Menu.Item>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      await act(async () => {
        input.focus();
      });
      await user.keyboard('[ArrowDown][ArrowDown]');

      // Virtual navigation keeps DOM focus on the input even for highlighted plain items.
      const plainItem = screen.getByRole('menuitem', { name: 'Plain item' });
      expect(plainItem).toHaveAttribute('tabindex', '-1');
      // `aria-expanded` is only valid on an item that owns a popup.
      expect(plainItem).not.toHaveAttribute('aria-expanded');
      const submenuTrigger = screen.getByRole('menuitem', { name: 'More folders' });
      expect(submenuTrigger).toHaveAttribute('tabindex', '-1');
      expect(submenuTrigger).toHaveAttribute('aria-expanded', 'false');
      expect(input).toHaveFocus();
    });
  

    it('retains the parent highlight when a submenu opens from a pointer', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger delay={0}>Move to folder</Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Filter folders" />
                              <Menu.List>
                                <Menu.Item>Documents</Menu.Item>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(parentInput).toHaveFocus();
      });

      const submenuTrigger = screen.getByRole('menuitem', { name: 'Move to folder' });
      await user.hover(submenuTrigger);

      await screen.findByRole('searchbox', { name: 'Filter folders' });
      expect(parentInput).toHaveAttribute('aria-activedescendant', submenuTrigger.id);
    });
  

    it('keeps an open submenu trigger mounted when its filter close is canceled', async () => {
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
                    <Menu.Group>
                      <Menu.FilterProvider>
                        <Menu.SubmenuRoot
                          open
                          onOpenChange={(open, details) => {
                            if (!open) {
                              details.cancel();
                            }
                          }}
                        >
                          <Menu.SubmenuTrigger delay={0}>Move to folder</Menu.SubmenuTrigger>
                          <Menu.Portal>
                            <Menu.Positioner>
                              <Menu.Popup>
                                <Menu.Input aria-label="Filter folders" />
                                <Menu.List>
                                  <Menu.Item>Documents</Menu.Item>
                                </Menu.List>
                              </Menu.Popup>
                            </Menu.Positioner>
                          </Menu.Portal>
                        </Menu.SubmenuRoot>
                      </Menu.FilterProvider>
                    </Menu.Group>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const parentInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      await screen.findByRole('searchbox', { name: 'Filter folders' });

      await user.type(parentInput, 'zzz');

      // The query really ran: it matches nothing, so only the canceled submenu trigger survives.
      expect(parentInput).toHaveValue('zzz');
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Rename' })).toBe(null);
      });

      expect(screen.getByRole('menuitem', { name: 'Move to folder' })).toBeVisible();
      expect(screen.getByRole('searchbox', { name: 'Filter folders' })).toBeVisible();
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
      expect(() => render(() => <Menu.Root>{part()}</Menu.Root>)).toThrow(
        `Base UI: <Menu.${name}> must be placed in a menu wrapped in <Menu.FilterProvider>.`,
      );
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

  const { render: renderUpstream } = createRenderer();
  describe('opening with a query', () => {
    it('keeps the matching items mounted', async () => {
      // DOM nodes survive Strict Mode's replayed effects; only a real remount creates new ones.
      const nodes = { Rename: new Set<Element>(), Copy: new Set<Element>() };
      function Tracked(props: { label: 'Rename' | 'Copy' }) {
        return (
          <span
            ref={(node) => {
              if (node) {
                nodes[props.label].add(node);
              }
            }}
          >
            {props.label}
          </span>
        );
      }

      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider defaultValue="e">
          <Menu.Root>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>
                      <Tracked label="Rename" />
                    </Menu.Item>
                    <Menu.Item>
                      <Tracked label="Copy" />
                    </Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const trigger = screen.getByRole('button', { name: 'Actions' });
      await user.click(trigger);

      const rename = await screen.findByRole('menuitem', { name: 'Rename' });
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Copy' })).toBe(null);
      });
      // A non-matching item renders once so its text can be read; a match is never remounted.
      expect(nodes.Copy.size).toBe(1);
      expect(nodes.Rename.size).toBe(1);
      expect(rename).toContainElement([...nodes.Rename][0] as HTMLElement);
    });
  });

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  

  describe('typeahead', () => {
    it('does not move the highlight while typing into the input', async () => {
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
                    <Menu.Item>Duplicate</Menu.Item>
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

      await user.keyboard('d');
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Rename' })).toBe(null);
      });
      expect(input).not.toHaveAttribute('aria-activedescendant');
    });
  });

  it('preserves input focus on item presses', async () => {
    await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item>Rename</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    const item = screen.getByRole('menuitem', { name: 'Rename' });
    const itemMouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });

    await act(async () => {
      item.dispatchEvent(itemMouseDown);
    });

    expect(itemMouseDown.defaultPrevented).toBe(true);
  });

  it('releases the highlight when the query is cleared', async () => {
    const onClick = vi.fn();
    const { user } = await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.Clear aria-label="Clear filter" />
                <Menu.List>
                  <Menu.Item onClick={onClick}>Apple</Menu.Item>
                  <Menu.Item>Banana</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    const input = screen.getByRole('searchbox', { name: 'Filter actions' });
    await user.type(input, 'ban');
    await waitFor(() => {
      expect(screen.queryByRole('menuitem', { name: 'Apple' })).toBe(null);
    });

    // Banana is now index 0.
    await user.keyboard('[ArrowDown]');
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('menuitem', { name: 'Banana' }).id,
    );

    await user.click(screen.getByLabelText('Clear filter'));

    // Apple takes index 0 back, so a kept highlight would activate the wrong item.
    await waitFor(() => {
      expect(input).not.toHaveAttribute('aria-activedescendant');
    });
    await user.keyboard('[Enter]');
    expect(onClick).toHaveBeenCalledTimes(0);
  });

  it('renders Empty when no items are registered at all', async () => {
    await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.Empty>No actions found</Menu.Empty>
                <Menu.List />
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    await waitFor(() => {
      expect(screen.getByText('No actions found')).toBeInTheDocument();
    });
  });

  it('keeps a group with no registered items visible while filtering', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Group>
                    <Menu.GroupLabel>Empty section</Menu.GroupLabel>
                  </Menu.Group>
                  <Menu.Item>Rename</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    await user.type(screen.getByRole('searchbox', { name: 'Filter actions' }), 'ren');

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
    });
    expect(screen.getByText('Empty section')).toBeVisible();
  });

  it('leaves modified editing keys to the input while an item is highlighted', async () => {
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
                  <Menu.Item>Duplicate</Menu.Item>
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
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-activedescendant', rename.id);
    });

    // `fireEvent` returns `false` when a handler called `preventDefault`, which would break the
    // browser-native selection and word/boundary movement these shortcuts perform.
    expect(fireEvent.keyDown(input, { key: 'ArrowDown', shiftKey: true })).toBe(true);
    expect(input).toHaveAttribute('aria-activedescendant', rename.id);

    expect(fireEvent.keyDown(input, { key: 'ArrowLeft', shiftKey: true })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'ArrowRight', altKey: true })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'Home', metaKey: true })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'End', shiftKey: true })).toBe(true);
    expect(input).toHaveAttribute('aria-activedescendant', rename.id);
  });

  it('does not open a highlighted submenu with a modified cross-axis key from the input', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger delay={0}>Share</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup data-testid="submenu-list">
                          <Menu.Item>Email</Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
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
    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Share' })).toHaveAttribute('data-highlighted');
    });

    fireEvent.keyDown(input, { key: 'ArrowRight', metaKey: true });
    expect(screen.queryByTestId('submenu-list')).toBe(null);

    await user.keyboard('[ArrowRight]');
    await screen.findByTestId('submenu-list');
  });

  it('calls onOpenChangeComplete when the menu opens and closes', async () => {
    const onOpenChangeComplete = vi.fn();
    const { user } = await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root onOpenChangeComplete={onOpenChangeComplete}>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item>Rename</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await waitFor(() => {
      expect(onOpenChangeComplete).toHaveBeenCalledWith(true);
    });

    await user.keyboard('[Escape]');
    await waitFor(() => {
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false);
    });
  });

  it('does not seed a highlight when the trigger regains focus while open', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item>Rename</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    const trigger = screen.getByRole('button', { name: 'Actions' });
    await user.click(trigger);
    const input = await screen.findByRole('searchbox', { name: 'Filter actions' });
    await waitFor(() => {
      expect(input).toHaveFocus();
    });

    // Safari focuses the trigger on mousedown before the closing click lands.
    await act(async () => {
      trigger.focus();
    });

    expect(input).not.toHaveAttribute('aria-activedescendant');
    expect(trigger).not.toHaveAttribute('aria-activedescendant');
    expect(screen.getByRole('menuitem', { name: 'Rename' })).not.toHaveAttribute(
      'data-highlighted',
    );
  });

  it('uses the id passed to Menu.Input', async () => {
    await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root open>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <label for="action-filter">Filter actions</label>
                <Menu.Input id="action-filter" />
                <Menu.List>
                  <Menu.Item>Rename</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    expect(screen.getByRole('searchbox', { name: 'Filter actions' })).toHaveAttribute(
      'id',
      'action-filter',
    );
  });

  it('removes Empty once the query matches again', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.Empty>No actions found</Menu.Empty>
                <Menu.List>
                  <Menu.Item>Rename</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    const input = screen.getByRole('searchbox', { name: 'Filter actions' });
    expect(screen.queryByText('No actions found')).toBe(null);

    await user.type(input, 'zzz');
    await waitFor(() => {
      expect(screen.getByText('No actions found')).toBeInTheDocument();
    });

    await user.clear(input);
    await user.type(input, 'ren');
    await waitFor(() => {
      expect(screen.queryByText('No actions found')).toBe(null);
    });
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
  });

  it('does not set aria-selected on highlighted items outside WebKit', async () => {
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

    const item = screen.getByRole('menuitem', { name: 'Rename' });
    await waitFor(() => {
      expect(item).toHaveAttribute('data-highlighted');
    });
    expect(item).not.toHaveAttribute('aria-selected');
  });

  describe('canceling changes', () => {
    it('stays closed when onOpenChange is canceled', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root onOpenChange={(_, eventDetails) => eventDetails.cancel()}>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Rename</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      await user.click(screen.getByRole('button', { name: 'Actions' }));

      expect(screen.queryByRole('menu')).toBe(null);
    });
  

    it('leaves a checkbox item unchecked when onCheckedChange is canceled', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.CheckboxItem
                      closeOnClick={false}
                      onCheckedChange={(_, eventDetails) => eventDetails.cancel()}
                    >
                      Show hidden
                    </Menu.CheckboxItem>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const item = screen.getByRole('menuitemcheckbox', { name: 'Show hidden' });
      await user.click(item);

      expect(item).toHaveAttribute('aria-checked', 'false');
    });
  
});

  

  describe('IME composition', () => {
    it('filters on the committed text, not the composition in progress', async () => {
      const onValueChange = vi.fn();
      await renderUpstream(() => (
        <Menu.FilterProvider onValueChange={onValueChange}>
          <Menu.Root open><Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.Empty>No actions found.</Menu.Empty>
                  <Menu.List>
                    <Menu.Item>日本語</Menu.Item>
                    <Menu.Item>Rename</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      fireEvent.compositionStart(input);
      fireEvent.input(input, { target: { value: 'にほ' } });

      expect(input).toHaveValue('にほ');
      expect(onValueChange).not.toHaveBeenCalled();
      await waitFor(() => { expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeVisible(); });
      expect(screen.queryByText('No actions found.')).toBe(null);

      fireEvent.input(input, { target: { value: '日本' } });
      fireEvent.compositionEnd(input);

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0][0]).toBe('日本');
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Rename' })).toBe(null);
      });
      await waitFor(() => { expect(screen.getByRole('menuitem', { name: '日本語' })).toBeVisible(); });
    });
  });

  describe('accessible names', () => {
    it('does not point the popup or list at a trigger that never rendered', async () => {
      await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Rename</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-labelledby');
      expect(screen.getByRole('menu')).not.toHaveAttribute('aria-labelledby');
    });
  

    it('labels the list with the trigger when no label is given', async () => {
      await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Rename</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const trigger = screen.getByRole('button', { name: 'Actions' });
      expect(screen.getByRole('menu')).toHaveAttribute('aria-labelledby', trigger.id);
    });
  

    it('omits aria-controls when the list renders with an explicitly empty id', async () => {
      await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List render="div" id="">
                    <Menu.Item>Rename</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-controls');
      });
      expect(screen.getByRole('menu').id).toBe('');
    });
  

    it('omits the list label when the trigger renders with an explicitly empty id', async () => {
      await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger render="button" id="">
              Actions
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Rename</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const list = screen.getByRole('menu');
      await waitFor(() => {
        expect(list).not.toHaveAttribute('aria-labelledby');
      });
      expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-labelledby');
    });
  
});

  

  

  

  describe('consumer props', () => {
    it('lets a consumer key handler on the input opt out of list navigation and activation', async () => {
      const onPress = vi.fn();
      await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input
                    aria-label="Filter actions"
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowUp' || event.key === 'Enter') {
                        event.preventBaseUIHandler();
                      }
                    }}
                  />
                  <Menu.List>
                    <Menu.Item onClick={onPress}>Rename</Menu.Item>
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

      fireEvent.keyDown(input, { key: 'ArrowDown' });
      await waitFor(() => {
        expect(input).toHaveAttribute(
          'aria-activedescendant',
          screen.getByRole('menuitem', { name: 'Rename' }).id,
        );
      });

      fireEvent.keyDown(input, { key: 'ArrowUp' });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('menuitem', { name: 'Rename' }).id,
      );
      expect(onPress).not.toHaveBeenCalled();
    });
  });

  describe('focus ownership inside the popup', () => {
    it('leaves focus on another control in the popup when the pointer moves', async () => {
      await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup data-testid="popup">
                  <Menu.Input aria-label="Filter actions" />
                  <button type="button">Auxiliary action</button>
                  <Menu.List>
                    <Menu.Item>Rename</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const auxiliary = screen.getByRole('button', { name: 'Auxiliary action' });
      await act(async () => {
        auxiliary.focus();
      });

      fireEvent.mouseMove(screen.getByTestId('popup'));

      expect(auxiliary).toHaveFocus();
    });
  

    it('restores the parent input highlight when the pointer returns from a plain submenu', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger delay={0}>Share</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup>
                            <Menu.List>
                              <Menu.Item>Email</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const input = screen.getByRole('searchbox', { name: 'Filter actions' });
      const trigger = screen.getByRole('menuitem', { name: 'Share' });
      await user.hover(trigger);
      const item = await screen.findByRole('menuitem', { name: 'Email' });
      fireEvent.mouseMove(item);
      expect(item).toHaveFocus();
      await waitFor(() => {
        expect(input).not.toHaveAttribute('data-highlighted');
      });

      fireEvent.mouseOver(trigger);
      expect(input).toHaveFocus();
      await waitFor(() => {
        expect(input).toHaveAttribute('data-highlighted');
      });
    });
  

    it('returns focus to the parent input once a pointer-opened submenu unmounts', async () => {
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
                    <Menu.FilterProvider>
                      <Menu.SubmenuRoot>
                        <Menu.SubmenuTrigger delay={0} closeDelay={0}>
                          Move to folder
                        </Menu.SubmenuTrigger>
                        <Menu.Portal>
                          <Menu.Positioner>
                            <Menu.Popup>
                              <Menu.Input aria-label="Filter folders" />
                              <Menu.List>
                                <Menu.Item>Documents</Menu.Item>
                              </Menu.List>
                            </Menu.Popup>
                          </Menu.Positioner>
                        </Menu.Portal>
                      </Menu.SubmenuRoot>
                    </Menu.FilterProvider>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      await user.hover(screen.getByRole('menuitem', { name: 'Move to folder' }));
      const submenuInput = await screen.findByRole('searchbox', { name: 'Filter folders' });
      fireEvent.mouseMove(submenuInput);
      await waitFor(() => {
        expect(submenuInput).toHaveFocus();
      });

      await user.hover(screen.getByRole('menuitem', { name: 'Rename' }));
      await waitFor(() => {
        expect(submenuInput).not.toBeInTheDocument();
      });

      const rootInput = screen.getByRole('searchbox', { name: 'Filter actions' });
      await waitFor(() => {
        expect(rootInput).toHaveFocus();
      });
      await waitFor(() => {
        expect(rootInput).toHaveAttribute('data-highlighted');
      });
    });
  
});

  

  

  describe('leaving the menu', () => {
    it('keeps input focus when a Shift+Tab close is canceled', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root
            defaultOpen
            onOpenChange={(open, details) => {
              if (!open) {
                details.cancel();
              }
            }}
          >
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item>Rename</Menu.Item>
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

      if (isJSDOM) {
        await user.tab({ shift: true });
      } else {
        const { userEvent: browserUser } = await import('vitest/browser');
        await act(async () => {
          await browserUser.keyboard('{Shift>}[Tab]{/Shift}');
        });
      }

      expect(input).toHaveFocus();
      expect(screen.getByRole('button', { name: 'Actions' })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      await user.type(input, 'r');
      expect(input).toHaveValue('r');
    });
  });

  describe('prop: keepMounted', () => {
    it('resets the query and highlight across a close and reopen', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal keepMounted>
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

      const trigger = screen.getByRole('button', { name: 'Actions' });
      await user.click(trigger);

      const input = await screen.findByRole('searchbox', { name: 'Filter actions' });
      await user.type(input, 'ren');
      await waitFor(() => {
        expect(screen.queryByRole('menuitem', { name: 'Delete' })).toBe(null);
      });

      await user.keyboard('[ArrowDown]');
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('menuitem', { name: 'Rename' }).id,
      );

      await user.keyboard('[Escape]');
      await user.click(trigger);

      // The parts stay mounted, so the query has to be cleared explicitly on close.
      await waitFor(() => {
        expect(screen.getByRole('searchbox', { name: 'Filter actions' })).toHaveValue('');
      });
      expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
      expect(screen.getByRole('searchbox', { name: 'Filter actions' })).not.toHaveAttribute(
        'aria-activedescendant',
      );
    });
  });

  describe('with a Viewport', () => {
    it('keeps real focus on the input while the cursor moves through the list', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Filter actions" />
                  <Menu.Viewport>
                    <Menu.List>
                      <Menu.Item>Rename</Menu.Item>
                      <Menu.Item>Delete</Menu.Item>
                    </Menu.List>
                  </Menu.Viewport>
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

      expect(input).toHaveFocus();
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('menuitem', { name: 'Rename' }).id,
      );
    });
  });

  describe('prop: autoHighlight', () => {
    it('clears a pointer highlight on pointer leave by default', async () => {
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
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ));

      const item = screen.getByRole('menuitem', { name: 'Rename' });
      await user.hover(item);
      await waitFor(() => {
        expect(item).toHaveAttribute('data-highlighted');
      });

      await user.unhover(item);

      // The mirror of the `autoHighlight="always"` case, which retains the highlight.
      await waitFor(() => {
        expect(item).not.toHaveAttribute('data-highlighted');
      });
    });
  });

  describe('prop: onItemHighlighted', () => {
    it.each(['vertical', 'horizontal'] as const)(
      'passes the keydown event to onItemHighlighted in a %s menu',
      async (orientation) => {
        const onItemHighlighted = vi.fn();
        const { user } = await renderUpstream(() => (
          <Menu.FilterProvider>
            <Menu.Root open orientation={orientation} onItemHighlighted={onItemHighlighted}>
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
        await act(async () => {
          input.focus();
        });
        await user.keyboard('[ArrowDown]');

        await waitFor(() => {
          expect(onItemHighlighted).toHaveBeenLastCalledWith(
            screen.getByRole('menuitem', { name: 'Rename' }),
            expect.anything(),
          );
        });
        const details = onItemHighlighted.mock.lastCall?.[1];
        expect(details.reason).toBe('keyboard');
        expect(details.event).toBeInstanceOf(KeyboardEvent);
        expect(details.event.key).toBe('ArrowDown');
      },
    );
  });
});
