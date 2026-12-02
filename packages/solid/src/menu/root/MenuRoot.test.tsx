import { popupConformanceTests, popupListConformanceTests, createRenderer } from '#test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Menu } from '..';
import { REASONS } from '../../internals/reasons';
import { PATIENT_CLICK_THRESHOLD } from '../../internals/constants';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

async function tick(ms: number) {
  vi.advanceTimersByTime(ms);
  await flushMicrotasks();
}

interface TestMenuProps {
  rootProps?: Menu.Root.Props | undefined;
  triggerProps?: Menu.Trigger.Props | undefined;
}

function BasicMenu(props: TestMenuProps): JSX.Element {
  return (
    <Menu.Root {...(props.rootProps ?? {})}>
      <Menu.Trigger data-testid="trigger" {...(props.triggerProps ?? {})}>
        Toggle
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner data-testid="positioner">
          <Menu.Popup data-testid="popup">
            <Menu.Item data-testid="item-1">1</Menu.Item>
            <Menu.Item data-testid="item-2">2</Menu.Item>
            <Menu.Item data-testid="item-3">3</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

describe('<Menu.Root />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('open state', () => {
    it('opens the menu when the trigger is clicked and closes it on a second click', async () => {
      render(() => <BasicMenu />);
      const trigger = screen.getByTestId('trigger');

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('menu')).toBeNull();

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('menu')).not.toBeNull();

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBeNull();
      });
    });

    it('opens with defaultOpen', async () => {
      render(() => <BasicMenu rootProps={{ defaultOpen: true }} />);
      await flushMicrotasks();

      expect(screen.getByRole('menu')).not.toBeNull();
    });

    it('stays open when open is controlled', async () => {
      const [open, setOpen] = createSignal(false);
      render(() => <BasicMenu rootProps={{ open: open() }} />);
      await flushMicrotasks();
      expect(screen.queryByRole('menu')).toBeNull();

      setOpen(true);
      await flushMicrotasks();
      expect(screen.getByRole('menu')).not.toBeNull();

      setOpen(false);
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBeNull();
      });
    });

    it('calls onOpenChange with the reason when opened by click', async () => {
      const onOpenChange = vi.fn();
      render(() => <BasicMenu rootProps={{ onOpenChange }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange.mock.calls[0][0]).toBe(true);
      expect(onOpenChange.mock.calls[0][1].reason).toBe(REASONS.triggerPress);
    });

    it('calls onOpenChange with escapeKey reason when dismissed with Escape', async () => {
      const onOpenChange = vi.fn();
      render(() => <BasicMenu rootProps={{ onOpenChange }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();
      expect(screen.getByRole('menu')).not.toBeNull();

      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBeNull();
      });
      const lastCall = onOpenChange.mock.calls[onOpenChange.mock.calls.length - 1];
      expect(lastCall[0]).toBe(false);
      expect(lastCall[1].reason).toBe(REASONS.escapeKey);
    });

    it('cancelling onOpenChange keeps the menu closed', async () => {
      const onOpenChange = vi.fn((nextOpen: boolean, eventDetails: any) => {
        eventDetails.cancel();
      });
      render(() => <BasicMenu rootProps={{ onOpenChange }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(onOpenChange).toHaveBeenCalled();
      expect(screen.queryByRole('menu')).toBeNull();
    });

    it('closes on outside press', async () => {
      render(() => (
        <div>
          <input data-testid="outside" />
          <BasicMenu />
        </div>
      ));
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();
      expect(screen.getByRole('menu')).not.toBeNull();

      const outside = screen.getByTestId('outside');
      fireEvent.pointerDown(outside);
      fireEvent.mouseDown(outside);
      fireEvent.mouseUp(outside);
      fireEvent.click(outside);
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBeNull();
      });
    });
  });

  describe('a11y attributes', () => {
    it('renders role="menu" on the popup and aria-haspopup on the trigger', async () => {
      render(() => <BasicMenu />);
      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveAttribute('aria-haspopup', 'menu');

      fireEvent.click(trigger);
      await flushMicrotasks();

      const popup = screen.getByRole('menu');
      expect(trigger).toHaveAttribute('aria-controls', popup.id);
      expect(popup).toHaveAttribute('aria-labelledby', trigger.id);

      const items = screen.getAllByRole('menuitem');
      expect(items.length).toBe(3);
    });

    it('sets aria-orientation on a horizontal popup', async () => {
      render(() => <BasicMenu rootProps={{ orientation: 'horizontal', defaultOpen: true }} />);
      await flushMicrotasks();
      expect(screen.getByRole('menu')).toHaveAttribute('aria-orientation', 'horizontal');
    });

    it('does not render aria-orientation on a vertical popup', async () => {
      render(() => <BasicMenu rootProps={{ defaultOpen: true }} />);
      await flushMicrotasks();
      expect(screen.getByRole('menu')).not.toHaveAttribute('aria-orientation');
    });
  });

  describe('keyboard navigation', () => {
    it('highlights the first item when opened with ArrowDown on the trigger', async () => {
      const user = userEvent.setup();
      render(() => <BasicMenu />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      expect(screen.getByRole('menu')).not.toBeNull();
      const item1 = screen.getByTestId('item-1');
      await waitFor(() => {
        expect(item1).toHaveFocus();
      });
    });

    it('highlights the last item when opened with ArrowUp on the trigger', async () => {
      const user = userEvent.setup();
      render(() => <BasicMenu />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowUp}');
      await flushMicrotasks();

      expect(screen.getByRole('menu')).not.toBeNull();
      const item3 = screen.getByTestId('item-3');
      await waitFor(() => {
        expect(item3).toHaveFocus();
      });
    });

    it('changes the highlighted item using the arrow keys', async () => {
      const user = userEvent.setup();
      render(() => <BasicMenu />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      const item1 = screen.getByTestId('item-1');
      const item2 = screen.getByTestId('item-2');
      const item3 = screen.getByTestId('item-3');

      await waitFor(() => {
        expect(item1).toHaveFocus();
      });

      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(item2).toHaveFocus();
      });

      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(item3).toHaveFocus();
      });

      await user.keyboard('{ArrowUp}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(item2).toHaveFocus();
      });
    });

    it('changes the highlighted item using Home and End', async () => {
      const user = userEvent.setup();
      render(() => <BasicMenu />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });

      await user.keyboard('{End}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByTestId('item-3')).toHaveFocus();
      });

      await user.keyboard('{Home}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });
    });

    it('loops focus when loopFocus is true (default)', async () => {
      const user = userEvent.setup();
      render(() => <BasicMenu />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowUp}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('item-3')).toHaveFocus();
      });

      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });
    });

    it('does not loop when loopFocus is false', async () => {
      const user = userEvent.setup();
      render(() => <BasicMenu rootProps={{ loopFocus: false }} />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowUp}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('item-3')).toHaveFocus();
      });

      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByTestId('item-3')).toHaveFocus();
      });
    });

    it('includes disabled items during keyboard navigation', async () => {
      const user = userEvent.setup();
      render(() => (
        <Menu.Root>
          <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item data-testid="item-1">1</Menu.Item>
                <Menu.Item data-testid="item-2" disabled>
                  2
                </Menu.Item>
                <Menu.Item data-testid="item-3">3</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });

      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();
      const item2 = screen.getByTestId('item-2');
      await waitFor(() => {
        expect(item2).toHaveFocus();
      });
      expect(item2).toHaveAttribute('data-disabled');
    });
  });

  describe('item activation', () => {
    it('activates an item with a click and closes the menu', async () => {
      const onClick = vi.fn();
      render(() => (
        <Menu.Root>
          <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item data-testid="item-1" onClick={onClick}>
                  1
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      const item = screen.getByTestId('item-1');
      fireEvent.click(item);
      await flushMicrotasks();

      expect(onClick).toHaveBeenCalledTimes(1);
      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBeNull();
      });
    });

    it('does not close the menu when closeOnClick is false', async () => {
      render(() => (
        <Menu.Root>
          <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item data-testid="item-1" closeOnClick={false}>
                  1
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      fireEvent.click(screen.getByTestId('item-1'));
      await flushMicrotasks();

      expect(screen.getByRole('menu')).not.toBeNull();
    });

    it('activates the highlighted item with Enter and closes the menu', async () => {
      const onClick = vi.fn();
      const user = userEvent.setup();
      render(() => (
        <Menu.Root>
          <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item data-testid="item-1" onClick={onClick}>
                  1
                </Menu.Item>
                <Menu.Item data-testid="item-2">2</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });

      await user.keyboard('{Enter}');
      await flushMicrotasks();

      expect(onClick).toHaveBeenCalled();
      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBeNull();
      });
    });

    it('does not activate a disabled item', async () => {
      const onClick = vi.fn();
      render(() => (
        <Menu.Root defaultOpen>
          <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item data-testid="item-1" disabled onClick={onClick}>
                  1
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));
      await flushMicrotasks();

      fireEvent.click(screen.getByTestId('item-1'));
      await flushMicrotasks();

      expect(onClick).not.toHaveBeenCalled();
    });
  });

  describe('typeahead', () => {
    it('highlights the item matching the typed text', async () => {
      const user = userEvent.setup();
      render(() => (
        <Menu.Root>
          <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item data-testid="apple">Apple</Menu.Item>
                <Menu.Item data-testid="banana">Banana</Menu.Item>
                <Menu.Item data-testid="cherry">Cherry</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('apple')).toHaveFocus();
      });

      await user.keyboard('c');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('cherry')).toHaveFocus();
      });
    });

    it('uses the label prop for text navigation', async () => {
      const user = userEvent.setup();
      render(() => (
        <Menu.Root>
          <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item data-testid="one" label="Apple">
                  1
                </Menu.Item>
                <Menu.Item data-testid="two" label="Zebra">
                  2
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByTestId('one')).toHaveFocus();
      });

      await user.keyboard('z');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByTestId('two')).toHaveFocus();
      });
    });
  });

  describe('focus management', () => {
    it('focuses the trigger after the menu is closed with Escape', async () => {
      const user = userEvent.setup();
      render(() => <BasicMenu />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByTestId('item-1')).toHaveFocus();
      });

      await user.keyboard('{Escape}');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBeNull();
      });
      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });
  });

  describe('prop: modal', () => {
    it('renders an internal backdrop when `true`', async () => {
      render(() => <BasicMenu rootProps={{ modal: true }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      const positioner = screen.getByTestId('positioner');
      expect(positioner.previousElementSibling).toHaveAttribute('role', 'presentation');
    });

    it('does not render an internal backdrop when `false`', async () => {
      render(() => <BasicMenu rootProps={{ modal: false }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      const positioner = screen.getByTestId('positioner');
      expect(positioner.previousElementSibling).toBe(null);
    });
  });

  describe('prop: openOnHover', () => {
    it('opens the menu when the trigger is hovered after the delay', async () => {
      vi.useFakeTimers();
      render(() => <BasicMenu triggerProps={{ openOnHover: true, delay: 100 }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.mouseEnter(trigger);
      fireEvent.mouseMove(trigger);
      await flushMicrotasks();

      expect(screen.queryByRole('menu')).toBeNull();

      await tick(99);
      expect(screen.queryByRole('menu')).toBeNull();

      await tick(1);
      expect(screen.getByRole('menu')).not.toBeNull();
    });

    it('closes the menu when the trigger is no longer hovered', async () => {
      vi.useFakeTimers();
      render(() => <BasicMenu triggerProps={{ openOnHover: true, delay: 100 }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.mouseEnter(trigger);
      fireEvent.mouseMove(trigger);
      await tick(100);
      expect(screen.getByRole('menu')).not.toBeNull();

      fireEvent.mouseLeave(trigger);
      await flushMicrotasks();
      await tick(PATIENT_CLICK_THRESHOLD);

      expect(screen.queryByRole('menu')).toBeNull();
    });
  });

  describe('prop: actionsRef', () => {
    it('unmounts the menu when the `unmount` method is called', async () => {
      const actionsRef: { current: Menu.Root.Actions | null } = { current: null };
      render(() => <BasicMenu rootProps={{ actionsRef }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();
      expect(screen.getByRole('menu')).not.toBeNull();

      actionsRef.current!.close();
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBeNull();
      });
    });
  });

  describe('transition data attributes', () => {
    it('applies data-open and transition status attributes to the popup', async () => {
      render(() => <BasicMenu rootProps={{ defaultOpen: true }} />);
      await flushMicrotasks();

      const popup = screen.getByTestId('popup');
      expect(popup).toHaveAttribute('data-open');
      const positioner = screen.getByTestId('positioner');
      expect(positioner).toHaveAttribute('data-open');
    });

    it('applies data-instant when the menu is closed via Escape', async () => {
      const user = userEvent.setup();

      function Controlled(): JSX.Element {
        return (
          <Menu.Root>
            <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
            <Menu.Portal keepMounted>
              <Menu.Positioner data-testid="positioner">
                <Menu.Popup data-testid="popup">
                  <Menu.Item>1</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        );
      }

      render(() => <Controlled />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      await user.keyboard('{Escape}');
      flush();

      const popup = screen.getByTestId('popup');
      expect(popup).toHaveAttribute('data-instant', 'dismiss');
    });
  });

  describe('controlled mode with onOpenChange', () => {
    it('reports outsidePress reason and lets the consumer control open', async () => {
      const onOpenChange = vi.fn();

      function App(): JSX.Element {
        const [open, setOpen] = createSignal(true);
        return (
          <div>
            <input data-testid="outside" />
            <Menu.Root
              open={open()}
              onOpenChange={(nextOpen, eventDetails) => {
                onOpenChange(nextOpen, eventDetails.reason);
                setOpen(nextOpen);
              }}
            >
              <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Item>1</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </div>
        );
      }

      render(() => <App />);
      await flushMicrotasks();
      expect(screen.getByRole('menu')).not.toBeNull();

      const outside = screen.getByTestId('outside');
      fireEvent.pointerDown(outside);
      fireEvent.mouseDown(outside);
      fireEvent.mouseUp(outside);
      fireEvent.click(outside);
      await flushMicrotasks();

      expect(onOpenChange).toHaveBeenCalledWith(false, REASONS.outsidePress);
      await waitFor(() => {
        expect(screen.queryByRole('menu')).toBeNull();
      });
    });
  });

  describe('prop: onItemHighlighted', () => {
    function HighlightMenu(props: { onItemHighlighted: Menu.Root.Props['onItemHighlighted'] }) {
      return (
        <Menu.Root onItemHighlighted={props.onItemHighlighted}>
          <Menu.Trigger>Toggle</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>One</Menu.Item>
                <Menu.Item>Two</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>Three</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Nested</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      );
    }

    it('passes the keydown event for keyboard highlights', async () => {
      const onItemHighlighted = vi.fn();
      const user = userEvent.setup();
      render(() => <HighlightMenu onItemHighlighted={onItemHighlighted} />);
      await flushMicrotasks();

      const trigger = screen.getByRole('button', { name: 'Toggle' });
      trigger.focus();
      await user.keyboard('[Enter]');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus();
      });

      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus();
      });

      const details = onItemHighlighted.mock.lastCall?.[1];
      expect(details.reason).toBe(REASONS.keyboard);
      expect(details.event).toBeInstanceOf(KeyboardEvent);
      expect(details.event.key).toBe('ArrowDown');
    });

    it('passes the keydown event for typeahead highlights', async () => {
      const onItemHighlighted = vi.fn();
      const user = userEvent.setup();
      render(() => <HighlightMenu onItemHighlighted={onItemHighlighted} />);
      await flushMicrotasks();

      const trigger = screen.getByRole('button', { name: 'Toggle' });
      trigger.focus();
      await user.keyboard('[Enter]');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus();
      });

      await user.keyboard('t');
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus();
      });

      const details = onItemHighlighted.mock.lastCall?.[1];
      expect(details.reason).toBe(REASONS.keyboard);
      expect(details.event).toBeInstanceOf(KeyboardEvent);
      expect(details.event.key).toBe('t');
    });

    it('passes native mouse and pointer events for pointer highlights', async () => {
      const onItemHighlighted = vi.fn();
      render(() => <HighlightMenu onItemHighlighted={onItemHighlighted} />);
      await flushMicrotasks();

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));
      await flushMicrotasks();
      const item = await screen.findByRole('menuitem', { name: 'Two' });
      const hoverEvent = new MouseEvent('mousemove', { bubbles: true });
      fireEvent(item, hoverEvent);
      await flushMicrotasks();
      await waitFor(() => {
        expect(onItemHighlighted).toHaveBeenLastCalledWith(item, expect.anything());
      });

      const details = onItemHighlighted.mock.lastCall?.[1];
      expect(details.reason).toBe(REASONS.pointer);
      expect(details.event).toBeInstanceOf(MouseEvent);
      expect(details.event).toBe(hoverEvent);
      expect(details.event).not.toBeInstanceOf(PointerEvent);

      // Solid port deviation: React maps `onPointerLeave` onto native `pointerout`, so the
      // upstream test fires `pointerout`. Solid attaches the native compound `pointerleave`
      // event, which is what `onItemHighlighted` receives here.
      const leaveEvent = new PointerEvent('pointerleave', {
        bubbles: true,
        pointerType: 'mouse',
      });
      fireEvent(item, leaveEvent);
      await flushMicrotasks();
      await waitFor(() => {
        expect(onItemHighlighted).toHaveBeenLastCalledWith(
          undefined,
          expect.objectContaining({ reason: 'pointer', event: leaveEvent }),
        );
      });
      expect(onItemHighlighted.mock.lastCall?.[1].event).toBe(leaveEvent);
    });

    it('passes the mouse event when a submenu trigger is hovered', async () => {
      const onItemHighlighted = vi.fn();
      render(() => <HighlightMenu onItemHighlighted={onItemHighlighted} />);
      await flushMicrotasks();

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));
      await flushMicrotasks();
      const submenuTrigger = await screen.findByRole('menuitem', { name: 'Three' });
      fireEvent.mouseEnter(submenuTrigger);
      await flushMicrotasks();
      await waitFor(() => {
        expect(onItemHighlighted).toHaveBeenLastCalledWith(submenuTrigger, expect.anything());
      });

      const details = onItemHighlighted.mock.lastCall?.[1];
      expect(details.reason).toBe(REASONS.pointer);
      expect(details.event).toBeInstanceOf(MouseEvent);
    });

    describe('reporting after the callback or the list changes', () => {
      function ReportingMenu(props: {
        onItemHighlighted?: () => Menu.Root.Props['onItemHighlighted'];
        inserted?: () => boolean;
      }) {
        return (
          <Menu.Root onItemHighlighted={props.onItemHighlighted?.()}>
            <Menu.Trigger>Toggle</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Show when={props.inserted?.()}>
                    <Menu.Item>Archive</Menu.Item>
                  </Show>
                  <Menu.Item>One</Menu.Item>
                  <Menu.Item>Two</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        );
      }

      async function openWithKeyboard(user: { keyboard: (text: string) => Promise<void> }) {
        const trigger = screen.getByRole('button', { name: 'Toggle' });
        trigger.focus();
        await user.keyboard('[Enter]');
        await flushMicrotasks();
        await waitFor(() => {
          expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus();
        });
      }

      it('does not report a stale highlight reason for a later list change', async () => {
        const onItemHighlighted = vi.fn();
        const user = userEvent.setup();
        const [inserted, setInserted] = createSignal(false);
        render(() => (
          <ReportingMenu onItemHighlighted={() => onItemHighlighted} inserted={inserted} />
        ));
        await flushMicrotasks();

        await openWithKeyboard(user);
        await user.keyboard('[ArrowDown]');
        await flushMicrotasks();
        await waitFor(() => {
          expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus();
        });
        expect(onItemHighlighted.mock.lastCall?.[1].reason).toBe(REASONS.keyboard);

        onItemHighlighted.mockClear();
        setInserted(true);
        await flushMicrotasks();

        await waitFor(() => {
          expect(onItemHighlighted).toHaveBeenCalled();
        });
        expect(onItemHighlighted.mock.lastCall?.[1].reason).toBe(REASONS.none);
      });

      it('reports highlights correctly after onItemHighlighted is removed and added back', async () => {
        const onItemHighlighted = vi.fn();
        const user = userEvent.setup();
        const [callback, setCallback] = createSignal<Menu.Root.Props['onItemHighlighted']>(
          () => onItemHighlighted,
        );
        render(() => <ReportingMenu onItemHighlighted={callback} />);
        await flushMicrotasks();

        await openWithKeyboard(user);
        const one = screen.getByRole('menuitem', { name: 'One' });
        const two = screen.getByRole('menuitem', { name: 'Two' });

        // Moving while unobserved, then back once observed again, reports the keyboard move.
        setCallback(() => undefined);
        await flushMicrotasks();
        await user.keyboard('[ArrowDown]');
        await flushMicrotasks();
        await waitFor(() => {
          expect(two).toHaveFocus();
        });
        setCallback(() => onItemHighlighted);
        await flushMicrotasks();
        onItemHighlighted.mockClear();
        await user.keyboard('[ArrowUp]');
        await flushMicrotasks();
        await waitFor(() => {
          expect(onItemHighlighted).toHaveBeenLastCalledWith(
            one,
            expect.objectContaining({ reason: REASONS.keyboard }),
          );
        });
      });

      it('reports clearing a highlight made before onItemHighlighted was added', async () => {
        const onItemHighlighted = vi.fn();
        const user = userEvent.setup();
        const [callback, setCallback] = createSignal<Menu.Root.Props['onItemHighlighted']>(
          () => undefined,
        );
        render(() => <ReportingMenu onItemHighlighted={callback} />);
        await flushMicrotasks();

        await user.click(screen.getByRole('button', { name: 'Toggle' }));
        await flushMicrotasks();
        const one = await screen.findByRole('menuitem', { name: 'One' });
        await user.hover(one);
        await flushMicrotasks();
        await waitFor(() => {
          expect(one).toHaveAttribute('data-highlighted');
        });

        setCallback(() => onItemHighlighted);
        await flushMicrotasks();
        await user.unhover(one);
        await flushMicrotasks();
        await waitFor(() => {
          expect(onItemHighlighted).toHaveBeenLastCalledWith(
            undefined,
            expect.objectContaining({ reason: REASONS.pointer }),
          );
        });
      });
    });
  });

  it('keeps focus in the menu when a Shift+Tab close is canceled', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.Root
        defaultOpen
        onOpenChange={(open, details) => {
          if (!open) {
            details.cancel();
          }
        }}
      >
        <Menu.Trigger>Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Item</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));

    const menu = screen.getByRole('menu');
    await waitFor(() => {
      expect(menu).toHaveFocus();
    });

    await user.tab({ shift: true });

    expect(menu).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Toggle' })).toHaveAttribute('aria-expanded', 'true');
  });

  describe('prop: highlightItemOnHover', () => {
    it('highlights an item on mouse move by default', async () => {
      const onItemHighlighted = vi.fn();
      await renderUpstream(() => (
        <Menu.Root open onItemHighlighted={onItemHighlighted}>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item data-testid="item-1">Item 1</Menu.Item>
                <Menu.Item data-testid="item-2">Item 2</Menu.Item>
                <Menu.Item data-testid="item-3">Item 3</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const item2 = screen.getByTestId('item-2');
      fireEvent.mouseMove(item2);

      await waitFor(() => {
        expect(item2).toHaveFocus();
      });
      expect(onItemHighlighted).toHaveBeenLastCalledWith(item2, {
        reason: REASONS.pointer,
        label: 'Item 2',
        event: expect.any(Event),
      });
    });

    it('does not highlight items from mouse movement when disabled', async () => {
      await renderUpstream(() => (
        <Menu.Root open highlightItemOnHover={false}>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item data-testid="item-1">Item 1</Menu.Item>
                <Menu.Item data-testid="item-2">Item 2</Menu.Item>
                <Menu.Item data-testid="item-3">Item 3</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const item2 = screen.getByTestId('item-2');
      fireEvent.mouseMove(item2);

      await flushMicrotasks();

      expect(item2).not.toHaveFocus();
    });
  });

  describe('trigger render cost', () => {
    it('does not re-render the trigger while navigating the list', async () => {
      let triggerRenders = 0;

      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger
            render={(props) => {
              triggerRenders += 1;
              return <button type="button" {...props} />;
            }}
          >
            Toggle
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                {Array.from({ length: 10 }, (_, index) => (
                  <Menu.Item>{`Item ${index}`}</Menu.Item>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      await user.click(screen.getByRole('button', { name: 'Toggle' }));
      await screen.findByRole('menu');
      await flushMicrotasks();

      triggerRenders = 0;
      await user.keyboard('[ArrowDown][ArrowDown][ArrowDown]');
      await flushMicrotasks();

      // The trigger's props do not depend on which item is highlighted. Keeping this at zero is
      // what stops `useListNavigation` from rebuilding them on every key, which re-rendered every
      // trigger of every menu and select in the library.
      expect(triggerRenders).toBe(0);
    });
  });
});

popupListConformanceTests({
  createComponent: ({ root, items, disabledItems, scrollerStyle, itemStyle, onItemClick }) => (
    <Menu.Root {...root}>
      <Menu.Trigger data-testid="trigger">Open menu</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="popup">
            <Menu.List data-testid="scroller" style={scrollerStyle}>
              {items.map((item) => (
                <Menu.Item
                  disabled={disabledItems.includes(item)}
                  style={itemStyle}
                  onClick={onItemClick}
                >
                  <span>{item}</span>
                </Menu.Item>
              ))}
            </Menu.List>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  ),
  render: createRenderer().render,
  itemRole: 'menuitem',
  listEnd: 'wrap',
});

popupConformanceTests({
  createComponent: (props) => (
    <Menu.Root {...props.root}>
      <Menu.Trigger {...props.trigger}>Open menu</Menu.Trigger>
      <Menu.Portal {...props.portal}>
        <Menu.Positioner>
          <Menu.Popup {...props.popup}>
            <Menu.Item>Item</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  ),
  render: createRenderer().render,
  triggerMouseAction: 'click',
  expectedPopupRole: 'menu',
});
