import { createRenderEffect, createSignal, flush } from 'solid-js';
import { isJSDOM, createRenderer, act, describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function CheckboxMenu(props: {
  itemProps?: Menu.CheckboxItem.Props | undefined;
  children?: JSX.Element;
}): JSX.Element {
  return (
    <Menu.Root defaultOpen>
      <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.CheckboxItem data-testid="item" {...(props.itemProps ?? {})}>
              Check me
              {props.children}
            </Menu.CheckboxItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

describe('<Menu.CheckboxItem />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders role="menuitemcheckbox" with aria-checked', async () => {
    render(() => <CheckboxMenu />);
    await flushMicrotasks();

    const item = screen.getByRole('menuitemcheckbox');
    expect(item).toHaveAttribute('aria-checked', 'false');
    expect(item).toHaveAttribute('data-unchecked');
  });

  it('toggles the checked state when clicked (uncontrolled)', async () => {
    render(() => <CheckboxMenu />);
    await flushMicrotasks();

    const item = screen.getByTestId('item');
    fireEvent.click(item);
    await flushMicrotasks();

    expect(item).toHaveAttribute('aria-checked', 'true');
    expect(item).toHaveAttribute('data-checked');

    fireEvent.click(item);
    await flushMicrotasks();

    expect(item).toHaveAttribute('aria-checked', 'false');
    expect(item).toHaveAttribute('data-unchecked');
  });

  it('respects defaultChecked', async () => {
    render(() => <CheckboxMenu itemProps={{ defaultChecked: true }} />);
    await flushMicrotasks();

    expect(screen.getByTestId('item')).toHaveAttribute('aria-checked', 'true');
  });

  it('keeps the menu open when toggled by default', async () => {
    render(() => <CheckboxMenu />);
    await flushMicrotasks();

    fireEvent.click(screen.getByTestId('item'));
    await flushMicrotasks();

    expect(screen.getByRole('menu')).not.toBeNull();
  });

  it('closes the menu when closeOnClick is true', async () => {
    render(() => <CheckboxMenu itemProps={{ closeOnClick: true }} />);
    await flushMicrotasks();

    fireEvent.click(screen.getByTestId('item'));
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
  });

  it('works as a controlled component', async () => {
    const onCheckedChange = vi.fn();
    const [checked, setChecked] = createSignal(false);

    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.CheckboxItem
                data-testid="item"
                checked={checked()}
                onCheckedChange={(nextChecked, eventDetails) => {
                  onCheckedChange(nextChecked, eventDetails.reason);
                  setChecked(nextChecked);
                }}
              >
                Check me
              </Menu.CheckboxItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const item = screen.getByTestId('item');
    expect(item).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(item);
    await flushMicrotasks();

    expect(onCheckedChange).toHaveBeenCalledWith(true, 'item-press');
    expect(item).toHaveAttribute('aria-checked', 'true');
  });

  it('cancelling onCheckedChange prevents the state change', async () => {
    render(() => (
      <CheckboxMenu
        itemProps={{
          onCheckedChange: (_nextChecked, eventDetails) => {
            eventDetails.cancel();
          },
        }}
      />
    ));
    await flushMicrotasks();

    const item = screen.getByTestId('item');
    fireEvent.click(item);
    await flushMicrotasks();

    expect(item).toHaveAttribute('aria-checked', 'false');
  });

  it('does not toggle when disabled', async () => {
    render(() => <CheckboxMenu itemProps={{ disabled: true }} />);
    await flushMicrotasks();

    const item = screen.getByTestId('item');
    expect(item).toHaveAttribute('data-disabled');

    fireEvent.click(item);
    await flushMicrotasks();

    expect(item).toHaveAttribute('aria-checked', 'false');
  });

  describe('<Menu.CheckboxItemIndicator />', () => {
    it('renders the indicator only while checked', async () => {
      render(() => (
        <CheckboxMenu>
          <Menu.CheckboxItemIndicator data-testid="indicator" />
        </CheckboxMenu>
      ));
      await flushMicrotasks();

      expect(screen.queryByTestId('indicator')).toBeNull();

      fireEvent.click(screen.getByTestId('item'));
      await flushMicrotasks();

      const indicator = screen.getByTestId('indicator');
      expect(indicator).toHaveAttribute('aria-hidden', 'true');
      expect(indicator).toHaveAttribute('data-checked');

      fireEvent.click(screen.getByTestId('item'));
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByTestId('indicator')).toBeNull();
      });
    });

    it('keeps the indicator mounted with keepMounted', async () => {
      render(() => (
        <CheckboxMenu>
          <Menu.CheckboxItemIndicator data-testid="indicator" keepMounted />
        </CheckboxMenu>
      ));
      await flushMicrotasks();

      const indicator = screen.getByTestId('indicator');
      expect(indicator).toHaveAttribute('data-unchecked');

      fireEvent.click(screen.getByTestId('item'));
      await flushMicrotasks();

      expect(indicator).toHaveAttribute('data-checked');
    });
  });

  describeConformance(
    (props) => <Menu.CheckboxItem {...props} />,
    () => ({
      render: (node) => {
        return render(() => <Menu.Root open>{node()}</Menu.Root>);
      },
      refInstanceof: window.HTMLDivElement,
    }),
  );

  describe('state management', () => {
    it.each([
      { checked: true, ariaChecked: 'true', dataState: 'checked' },
      { checked: false, ariaChecked: 'false', dataState: 'unchecked' },
    ])(
      'adds the state and ARIA attributes when checked=$checked',
      async ({ checked, ariaChecked, dataState }) => {
        const { user } = await renderUpstream(() => (
          <Menu.Root>
            <Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.CheckboxItem checked={checked}>Item</Menu.CheckboxItem>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));

        const trigger = screen.getByRole('button', { name: 'Open' });
        await user.click(trigger);

        const item = screen.getByRole('menuitemcheckbox');
        expect(item).toHaveAttribute('aria-checked', ariaChecked);
        expect(item).toHaveAttribute(`data-${dataState}`, '');
      },
    );

    it('toggles the checked state when clicked', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem>Item</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await user.click(trigger);

      const item = screen.getByRole('menuitemcheckbox');
      await user.click(item);

      expect(item).toHaveAttribute('aria-checked', 'true');
      expect(item).toHaveAttribute('data-checked', '');

      await user.click(item);

      expect(item).toHaveAttribute('aria-checked', 'false');
      expect(item).toHaveAttribute('data-unchecked', '');
    });

    it('toggles with Space after closing during typeahead and reopening', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem>Settings</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await act(async () => {
        trigger.focus();
      });
      await user.keyboard('[Enter]');
      await waitFor(() => {
        expect(screen.getByRole('menuitemcheckbox')).toHaveFocus();
      });

      await user.keyboard('s[Escape]');
      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });

      await user.keyboard('[Enter]');
      const item = screen.getByRole('menuitemcheckbox');
      await waitFor(() => {
        expect(item).toHaveFocus();
      });
      expect(item).toHaveAttribute('aria-checked', 'false');

      await user.keyboard('[Space]');
      expect(item).toHaveAttribute('aria-checked', 'true');
    });

    it.skipIf(isJSDOM)(
      'does not toggle when Space is pressed during an active typeahead session',
      async () => {
        const onCheckedChange = vi.fn();
        const { user } = await renderUpstream(() => (
          <Menu.Root open>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.CheckboxItem onCheckedChange={onCheckedChange}>Item One</Menu.CheckboxItem>
                  <Menu.CheckboxItem onCheckedChange={onCheckedChange}>Item Two</Menu.CheckboxItem>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));

        const [itemOne, itemTwo] = screen.getAllByRole('menuitemcheckbox');

        await act(async () => {
          itemOne.focus();
        });

        await user.keyboard('Item T');

        await waitFor(() => {
          expect(itemTwo).toHaveFocus();
        });

        await user.keyboard('[Space]');
        await user.keyboard('[Space]');

        expect(onCheckedChange.mock.calls.length > 0).toBe(false);
        expect(itemTwo).toHaveAttribute('aria-checked', 'false');
      },
    );

    it('calls `onCheckedChange` when the item is clicked', async () => {
      const onCheckedChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem onCheckedChange={onCheckedChange}>Item</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await user.click(trigger);

      const item = screen.getByRole('menuitemcheckbox');
      await user.click(item);

      expect(onCheckedChange.mock.calls.length).toBe(1);
      expect(onCheckedChange.mock.lastCall?.[0]).toBe(true);

      await user.click(item);

      expect(onCheckedChange.mock.calls.length).toBe(2);
      expect(onCheckedChange.mock.lastCall?.[0]).toBe(false);
    });

    it('does not toggle when `onCheckedChange` cancels the event', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem
                  onCheckedChange={(_, eventDetails) => {
                    eventDetails.cancel();
                  }}
                >
                  Item
                </Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await user.click(trigger);

      const item = screen.getByRole('menuitemcheckbox');
      await user.click(item);

      expect(item).toHaveAttribute('aria-checked', 'false');
      expect(item).not.toHaveAttribute('data-checked');
    });

    it('keeps the state when closed and reopened', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root modal={false}>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal keepMounted>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem>Item</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await act(() => {
        trigger.focus();
      });

      await user.keyboard('{Enter}');

      const item = screen.getByRole('menuitemcheckbox');
      await user.click(item);

      await user.keyboard('{Enter}');
      await user.keyboard('{Enter}');

      const itemAfterReopen = screen.getByRole('menuitemcheckbox');
      expect(itemAfterReopen).toHaveAttribute('aria-checked', 'true');
      expect(itemAfterReopen).toHaveAttribute('data-checked');
    });

    it(`toggles the checked state when Space is pressed`, async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem>Item</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await act(async () => {
        trigger.focus();
      });
      await user.keyboard('[ArrowDown]');
      const item = screen.getByRole('menuitemcheckbox');

      await waitFor(() => {
        expect(item).toHaveFocus();
      });

      await user.keyboard(`[Space]`);
      expect(item).toHaveAttribute('data-checked', '');

      await user.keyboard(`[Space]`);
      expect(item).toHaveAttribute('data-unchecked', '');
    });

    it(`toggles the checked state when Enter is pressed`, async ({ skip }) => {
      if (isJSDOM) {
        skip();
      }

      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem>Item</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await act(async () => {
        trigger.focus();
      });

      await user.keyboard('[ArrowDown]');
      const item = screen.getByRole('menuitemcheckbox');

      await waitFor(() => {
        expect(item).toHaveFocus();
      });

      await user.keyboard(`[Enter]`);
      expect(item).toHaveAttribute('data-checked', '');
    });
  });

  describe('prop: closeOnClick', () => {
    it('when `closeOnClick=true`, closes the menu when the item is clicked', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem closeOnClick>Item</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await user.click(trigger);

      const item = screen.getByRole('menuitemcheckbox');
      await user.click(item);

      expect(screen.queryByRole('menu')).toBe(null);
    });

    it('does not close the menu when the item is clicked by default', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem>Item</Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await user.click(trigger);

      const item = screen.getByRole('menuitemcheckbox');
      await user.click(item);

      expect(screen.queryByRole('menu')).not.toBe(null);
    });
  });

  describe('prop: focusableWhenDisabled', () => {
    it('can be focused but not interacted with when disabled', async () => {
      const handleCheckedChange = vi.fn();
      const handleClick = vi.fn();
      const handleKeyDown = vi.fn();
      const handleKeyUp = vi.fn();

      await renderUpstream(() => (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.CheckboxItem
                  disabled
                  onCheckedChange={handleCheckedChange}
                  onClick={handleClick}
                  onKeyDown={handleKeyDown}
                  onKeyUp={handleKeyUp}
                >
                  Item
                </Menu.CheckboxItem>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const item = screen.getByRole('menuitemcheckbox');
      await act(() => item.focus());
      expect(item).toHaveFocus();

      fireEvent.keyDown(item, { key: 'Enter' });
      expect(handleKeyDown.mock.calls.length).toBe(0);
      expect(handleClick.mock.calls.length).toBe(0);
      expect(handleCheckedChange.mock.calls.length).toBe(0);

      fireEvent.keyUp(item, { key: 'Space' });
      expect(handleKeyUp.mock.calls.length).toBe(0);
      expect(handleClick.mock.calls.length).toBe(0);
      expect(handleCheckedChange.mock.calls.length).toBe(0);

      fireEvent.click(item);
      expect(handleKeyDown.mock.calls.length).toBe(0);
      expect(handleKeyUp.mock.calls.length).toBe(0);
      expect(handleClick.mock.calls.length).toBe(0);
      expect(handleCheckedChange.mock.calls.length).toBe(0);
    });
  });

  it('perf: does not rerender menu items unnecessarily', async ({ skip }) => {
    if (isJSDOM) {
      skip();
    }

    const renderItem1Spy = vi.fn();
    const renderItem2Spy = vi.fn();
    const renderItem3Spy = vi.fn();
    const renderItem4Spy = vi.fn();

    await renderUpstream(() => (
      <Menu.Root open>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.CheckboxItem
                render={(props, state) => {
                  createRenderEffect(
                    () => state.highlighted,
                    (highlighted) => {
                      renderItem1Spy(highlighted);
                    },
                  );
                  return <li {...props} />;
                }}
                id="item-1"
              >
                1
              </Menu.CheckboxItem>
              <Menu.CheckboxItem
                render={(props, state) => {
                  createRenderEffect(
                    () => state.highlighted,
                    (highlighted) => {
                      renderItem2Spy(highlighted);
                    },
                  );
                  return <li {...props} />;
                }}
                id="item-2"
              >
                2
              </Menu.CheckboxItem>
              <Menu.CheckboxItem
                render={(props, state) => {
                  createRenderEffect(
                    () => state.highlighted,
                    (highlighted) => {
                      renderItem3Spy(highlighted);
                    },
                  );
                  return <li {...props} />;
                }}
                id="item-3"
              >
                3
              </Menu.CheckboxItem>
              <Menu.CheckboxItem
                render={(props, state) => {
                  createRenderEffect(
                    () => state.highlighted,
                    (highlighted) => {
                      renderItem4Spy(highlighted);
                    },
                  );
                  return <li {...props} />;
                }}
                id="item-4"
              >
                4
              </Menu.CheckboxItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));

    const menuItems = screen.getAllByRole('menuitemcheckbox');
    await act(async () => {
      menuItems[0].focus();
    });

    renderItem1Spy.mockClear();
    renderItem2Spy.mockClear();
    renderItem3Spy.mockClear();
    renderItem4Spy.mockClear();

    expect(renderItem1Spy.mock.calls.length).toBe(0);

    fireEvent.keyDown(menuItems[0], { key: 'ArrowDown' }); // highlights '2'

    // Each affected item observes its new highlight once.

    await waitFor(
      () => {
        expect(renderItem1Spy.mock.calls.length).toBe(1); // '1' rerenders as it loses highlight
      },
      { timeout: 1000 },
    );

    await waitFor(
      () => {
        expect(renderItem2Spy.mock.calls.length).toBe(1); // '2' rerenders as it receives highlight
      },
      { timeout: 1000 },
    );

    // neither the highlighted nor the selected state of these options changed,
    // so they don't need to rerender:
    expect(renderItem3Spy.mock.calls.length).toBe(0);
    expect(renderItem4Spy.mock.calls.length).toBe(0);
  });
});
