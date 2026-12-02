import { createRenderer , flushMicrotasks , act , describeConformance, isJSDOM } from '#test-utils';
import { waitFor , fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { NavigationMenu } from '..';
import type { NavigationMenuRoot } from './NavigationMenuRoot';
import { OPEN_DELAY } from '../utils/constants';
import { PATIENT_CLICK_THRESHOLD } from '../../internals/constants';
import { REASONS } from '../../internals/reasons';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

async function tick(ms: number) {
  vi.advanceTimersByTime(ms);
  await settle();
}

function hoverTrigger(trigger: Element) {
  fireEvent.mouseEnter(trigger);
  fireEvent.mouseMove(trigger);
}

interface TestNavigationMenuProps extends NavigationMenuRoot.Props {
  keepMountedPortal?: boolean | undefined;
  keepMountedContent?: boolean | undefined;
}

function TestNavigationMenu(props: TestNavigationMenuProps): JSX.Element {
  return (
    <NavigationMenu.Root
      value={props.value}
      defaultValue={props.defaultValue}
      onValueChange={props.onValueChange}
      delay={props.delay}
      closeDelay={props.closeDelay}
      orientation={props.orientation}
      actionsRef={props.actionsRef}
      onOpenChangeComplete={props.onOpenChangeComplete}
    >
      <NavigationMenu.List data-testid="list">
        <NavigationMenu.Item value="item-1">
          <NavigationMenu.Trigger data-testid="trigger-1">Item 1</NavigationMenu.Trigger>
          <NavigationMenu.Content
            data-testid="popup-1"
            keepMounted={props.keepMountedContent ?? false}
          >
            <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
            <NavigationMenu.Link href="#link-2">Link 2</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item value="item-2">
          <NavigationMenu.Trigger data-testid="trigger-2">Item 2</NavigationMenu.Trigger>
          <NavigationMenu.Content
            data-testid="popup-2"
            keepMounted={props.keepMountedContent ?? false}
          >
            <NavigationMenu.Link href="#link-3">Link 3</NavigationMenu.Link>
            <NavigationMenu.Link href="#link-4">Link 4</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
      </NavigationMenu.List>

      <NavigationMenu.Portal keepMounted={props.keepMountedPortal ?? false}>
        <NavigationMenu.Positioner data-testid="top-level-positioner">
          <NavigationMenu.Popup data-testid="popup-root">
            <NavigationMenu.Viewport data-testid="viewport" />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  );
}

describe.skipIf(!isJSDOM)('<NavigationMenu.Root />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not apply aria-orientation to the top-level list or root element', async () => {
    render(() => <TestNavigationMenu />);
    await settle();

    const list = screen.getByTestId('list');
    expect(list).not.toHaveAttribute('aria-orientation');
    expect(list.closest('nav')).not.toHaveAttribute('aria-orientation');
  });

  describe('interactions', () => {
    it('opens on hover with mouse input', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      hoverTrigger(trigger);
      await tick(OPEN_DELAY);

      expect(screen.queryByTestId('popup-1')).not.toBe(null);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('blocks pointer events on the list while traversing from a top-level trigger to the popup', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');
      const topLevelList = trigger.closest('ul') as HTMLElement;

      hoverTrigger(trigger);
      await tick(OPEN_DELAY);

      expect(screen.queryByTestId('popup-1')).not.toBe(null);
      expect(topLevelList.style.pointerEvents).toBe('none');
      expect(document.body.style.pointerEvents).toBe('');

      fireEvent.mouseEnter(screen.getByTestId('top-level-positioner'));
      await settle();

      expect(topLevelList.style.pointerEvents).toBe('');
    });

    it('opens on click with mouse input', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      fireEvent.click(trigger);
      await settle();

      expect(screen.queryByTestId('popup-1')).not.toBe(null);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('does not close menu when clicking a different trigger with mouse', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger1 = screen.getByTestId('trigger-1');
      const trigger2 = screen.getByTestId('trigger-2');

      fireEvent.click(trigger1);
      await settle();
      expect(trigger1).toHaveAttribute('aria-expanded', 'true');

      fireEvent.click(trigger2);
      await settle();

      expect(trigger1).toHaveAttribute('aria-expanded', 'false');
      expect(trigger2).toHaveAttribute('aria-expanded', 'true');
      expect(screen.queryByTestId('popup-2')).not.toBe(null);
    });

    it('closes when pressing Escape', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      fireEvent.click(trigger);
      await settle();
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      fireEvent.keyDown(trigger, { key: 'Escape' });
      await tick(100);

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByTestId('popup-1')).toBe(null);
    });

    it('returns focus to the trigger when closing with Escape from inside the popup', async () => {
      render(() => (
        <div>
          <button data-testid="first" />
          <TestNavigationMenu />
          <button data-testid="last" />
        </div>
      ));
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      fireEvent.click(trigger);
      await settle();
      expect(screen.queryByTestId('popup-1')).not.toBe(null);

      const link = screen.getByRole('link', { name: 'Link 1' });
      link.focus();
      await settle();
      expect(link).toHaveFocus();

      fireEvent.keyDown(link, { key: 'Escape' });
      await tick(100);

      expect(screen.queryByTestId('popup-1')).toBe(null);
      expect(trigger).toHaveFocus();
    });

    it('switches viewport content when activating another item', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger1 = screen.getByTestId('trigger-1');
      const trigger2 = screen.getByTestId('trigger-2');

      fireEvent.click(trigger1);
      await settle();

      const viewport = screen.getByTestId('viewport');
      const popup1 = screen.getByTestId('popup-1');
      expect(viewport.contains(popup1)).toBe(true);
      expect(screen.queryByTestId('popup-2')).toBe(null);

      fireEvent.click(trigger2);
      await tick(100);

      const popup2 = screen.getByTestId('popup-2');
      expect(viewport.contains(popup2)).toBe(true);
      expect(screen.queryByTestId('popup-1')).toBe(null);
    });
  });

  describe('patient click threshold', () => {
    it('stays open if hovered then clicked within the patient threshold', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      hoverTrigger(trigger);
      await tick(OPEN_DELAY);

      expect(screen.queryByTestId('popup-1')).not.toBe(null);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      fireEvent.click(trigger);
      await settle();

      expect(screen.queryByTestId('popup-1')).not.toBe(null);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('closes if hovered then clicked after the patient threshold', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      hoverTrigger(trigger);
      await tick(OPEN_DELAY);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      await tick(PATIENT_CLICK_THRESHOLD);

      fireEvent.click(trigger);
      await tick(100);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('prop: defaultValue', () => {
    it('should respect defaultValue', async () => {
      render(() => <TestNavigationMenu defaultValue="item-1" />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(screen.queryByTestId('popup-1')).not.toBe(null);
    });
  

    it('disables popup and arrow transitions while a kept portal opens', async () => {
      await renderUpstream(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item value="item-1">
              <NavigationMenu.Trigger data-testid="trigger-1">Item 1</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal keepMounted>
            <NavigationMenu.Positioner>
              <NavigationMenu.Popup data-testid="popup-root">
                <NavigationMenu.Arrow data-testid="arrow" />
                <NavigationMenu.Viewport />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      ));

      fireEvent.click(screen.getByTestId('trigger-1'));

      expect(screen.getByTestId('popup-root')).toHaveStyle({
        transition: 'none',
      });
      expect(screen.getByTestId('arrow')).toHaveStyle({
        transition: 'none',
      });

      await tick(100);
      expect(screen.getByTestId('popup-root')).not.toHaveStyle({ transition: 'none' });
      expect(screen.getByTestId('arrow')).not.toHaveStyle({
        transition: 'none',
      });
    });
  
});

  describe('prop: onValueChange', () => {
    it('should call onValueChange when value changes', async () => {
      const onValueChange = vi.fn();
      render(() => <TestNavigationMenu onValueChange={onValueChange} />);
      await settle();
      const trigger1 = screen.getByTestId('trigger-1');
      const trigger2 = screen.getByTestId('trigger-2');

      fireEvent.click(trigger1);
      await settle();
      expect(onValueChange.mock.calls.length).toBe(1);
      expect(onValueChange.mock.lastCall?.[0]).toBe('item-1');

      fireEvent.click(trigger2);
      await settle();
      expect(onValueChange.mock.calls.length).toBe(2);
      expect(onValueChange.mock.lastCall?.[0]).toBe('item-2');
    });

    it('provides the reason in the event details', async () => {
      const onValueChange = vi.fn();
      render(() => <TestNavigationMenu onValueChange={onValueChange} />);
      await settle();

      fireEvent.click(screen.getByTestId('trigger-1'));
      await settle();

      expect(onValueChange.mock.lastCall?.[1].reason).toBe(REASONS.triggerPress);

      fireEvent.keyDown(screen.getByTestId('trigger-1'), { key: 'Escape' });
      await tick(100);

      expect(onValueChange.mock.lastCall?.[0]).toBe(null);
      expect(onValueChange.mock.lastCall?.[1].reason).toBe(REASONS.escapeKey);
    });

    it('does not open when onValueChange cancels the interaction', async () => {
      const onValueChange = vi.fn(
        (_nextValue: unknown, eventDetails: NavigationMenuRoot.ChangeEventDetails) => {
          eventDetails.cancel();
        },
      );
      render(() => <TestNavigationMenu onValueChange={onValueChange} />);
      await settle();

      fireEvent.click(screen.getByTestId('trigger-1'));
      await settle();

      expect(onValueChange.mock.calls.length).toBe(1);
      expect(screen.getByTestId('trigger-1')).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByTestId('popup-1')).toBe(null);
    });

    it.each([
      ['0', 0],
      ['empty string', ''],
      ['false', false],
    ] as const)(
      'treats a falsy item value (%s) as a valid open value',
      async (_label, itemValue) => {
        const onValueChange = vi.fn();
        render(() => (
          <NavigationMenu.Root onValueChange={onValueChange}>
            <NavigationMenu.List>
              <NavigationMenu.Item value={itemValue}>
                <NavigationMenu.Trigger data-testid="trigger-0">Zero</NavigationMenu.Trigger>
                <NavigationMenu.Content data-testid="popup-0">
                  <NavigationMenu.Link href="#link-0">Zero link</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Item>
            </NavigationMenu.List>
            <NavigationMenu.Portal>
              <NavigationMenu.Positioner>
                <NavigationMenu.Popup>
                  <NavigationMenu.Viewport />
                </NavigationMenu.Popup>
              </NavigationMenu.Positioner>
            </NavigationMenu.Portal>
          </NavigationMenu.Root>
        ));
        await settle();

        const trigger = screen.getByTestId('trigger-0');

        fireEvent.click(trigger);
        await settle();

        expect(onValueChange.mock.calls.length).toBe(1);
        expect(onValueChange.mock.lastCall?.[0]).toBe(itemValue);
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
        expect(screen.queryByTestId('popup-0')).not.toBe(null);
      },
    );

    it('should be controlled by value prop', async () => {
      const [value, setValue] = createSignal<string | null>('item-1');
      render(() => <TestNavigationMenu value={value()} />);
      await settle();

      const trigger1 = screen.getByTestId('trigger-1');
      const trigger2 = screen.getByTestId('trigger-2');
      expect(trigger1).toHaveAttribute('aria-expanded', 'true');

      setValue('item-2');
      await tick(100);

      expect(trigger1).toHaveAttribute('aria-expanded', 'false');
      expect(trigger2).toHaveAttribute('aria-expanded', 'true');
      expect(screen.queryByTestId('popup-2')).not.toBe(null);
    });
  });

  describe('prop: delay', () => {
    it('respects custom delay value', async () => {
      const customDelay = 100;
      render(() => <TestNavigationMenu delay={customDelay} />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      hoverTrigger(trigger);
      await tick(customDelay - 25);

      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      await tick(50);

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });
  });

  describe('prop: closeDelay', () => {
    it('respects custom closeDelay value', async () => {
      const customCloseDelay = 100;
      render(() => <TestNavigationMenu closeDelay={customCloseDelay} />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      hoverTrigger(trigger);
      await tick(OPEN_DELAY);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      fireEvent.mouseLeave(trigger);
      await tick(customCloseDelay - 25);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      await tick(50);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('prop: disabled', () => {
    function DisabledTriggerMenu(): JSX.Element {
      return (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item value="item-1">
              <NavigationMenu.Trigger data-testid="trigger-1" disabled>
                Item 1
              </NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="popup-1">
                <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner>
              <NavigationMenu.Popup>
                <NavigationMenu.Viewport />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      );
    }

    it('does not open on hover when the trigger is disabled', async () => {
      render(() => <DisabledTriggerMenu />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      hoverTrigger(trigger);
      await tick(OPEN_DELAY);

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByTestId('popup-1')).toBe(null);
    });

    it('does not open on click when the trigger is disabled', async () => {
      render(() => <DisabledTriggerMenu />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      fireEvent.click(trigger);
      await settle();

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByTestId('popup-1')).toBe(null);
    });
  });

  describe('prop: actionsRef', () => {
    function preventUnmountOnClose(value: unknown, details: NavigationMenuRoot.ChangeEventDetails) {
      if (value == null) {
        details.preventUnmountOnClose();
      }
    }

    function closeCalls(onOpenChangeComplete: ReturnType<typeof vi.fn>) {
      return onOpenChangeComplete.mock.calls.filter(([open]) => !open);
    }

    it('automatically unmounts with an actions ref and completes closing once', async () => {
      const actionsRef: { current: NavigationMenuRoot.Actions | null } = { current: null };
      const onOpenChangeComplete = vi.fn();
      const [value, setValue] = createSignal<string | null>('item-1');

      render(() => (
        <TestNavigationMenu
          value={value()}
          actionsRef={actionsRef}
          onOpenChangeComplete={onOpenChangeComplete}
        />
      ));
      await settle();

      expect(actionsRef.current?.unmount).toBeTypeOf('function');
      expect(screen.queryByTestId('popup-root')).not.toBe(null);

      setValue(null);
      await tick(100);

      expect(screen.queryByTestId('popup-root')).toBe(null);
      expect(closeCalls(onOpenChangeComplete)).toHaveLength(1);

      // Calling the action after the automatic unmount must not repeat the completion.
      actionsRef.current?.unmount();
      await settle();
      expect(closeCalls(onOpenChangeComplete)).toHaveLength(1);
    });

    it('keeps the popup mounted until the unmount action completes closing', async () => {
      const actionsRef: { current: NavigationMenuRoot.Actions | null } = { current: null };
      const onOpenChangeComplete = vi.fn();
      const [value, setValue] = createSignal<string | null>('item-1');

      render(() => (
        <TestNavigationMenu
          value={value()}
          actionsRef={actionsRef}
          onOpenChangeComplete={onOpenChangeComplete}
          onValueChange={preventUnmountOnClose}
        />
      ));
      await settle();
      expect(screen.queryByTestId('popup-root')).not.toBe(null);

      // The controlled close never runs `onValueChange`, so it doesn't opt out on its own.
      actionsRef.current?.close();
      await tick(100);
      expect(screen.queryByTestId('popup-root')).not.toBe(null);

      setValue(null);
      await tick(100);
      expect(screen.queryByTestId('popup-root')).not.toBe(null);
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false);

      actionsRef.current?.unmount();
      await settle();

      expect(screen.queryByTestId('popup-root')).toBe(null);
      expect(closeCalls(onOpenChangeComplete)).toHaveLength(1);
    });

    it('closes through the `close` action so `onValueChange` can opt out', async () => {
      const actionsRef: { current: NavigationMenuRoot.Actions | null } = { current: null };
      const onValueChange = vi.fn();

      render(() => (
        <TestNavigationMenu
          defaultValue="item-1"
          actionsRef={actionsRef}
          onValueChange={onValueChange}
        />
      ));
      await settle();
      expect(screen.getByTestId('trigger-1')).toHaveAttribute('aria-expanded', 'true');

      actionsRef.current?.close();
      await settle();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0][0]).toBe(null);
      expect(onValueChange.mock.calls[0][1].reason).toBe(REASONS.imperativeAction);
      expect(screen.getByTestId('trigger-1')).toHaveAttribute('aria-expanded', 'false');
    });

    it('keeps the opt-out when the `close` action is called again while closed', async () => {
      const actionsRef: { current: NavigationMenuRoot.Actions | null } = { current: null };
      const onOpenChangeComplete = vi.fn();

      render(() => (
        <TestNavigationMenu
          defaultValue="item-1"
          actionsRef={actionsRef}
          onOpenChangeComplete={onOpenChangeComplete}
          onValueChange={preventUnmountOnClose}
        />
      ));
      await settle();

      actionsRef.current?.close();
      await settle();
      actionsRef.current?.close();
      await tick(100);

      expect(screen.queryByTestId('popup-root')).not.toBe(null);
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false);

      actionsRef.current?.unmount();
      await settle();
      expect(screen.queryByTestId('popup-root')).toBe(null);
      expect(closeCalls(onOpenChangeComplete)).toHaveLength(1);
    });

    it('keeps the opt-out when focus leaves the trigger during a manual exit', async () => {
      const actionsRef: { current: NavigationMenuRoot.Actions | null } = { current: null };
      const onOpenChangeComplete = vi.fn();

      render(() => (
        <div>
          <TestNavigationMenu
            defaultValue="item-1"
            actionsRef={actionsRef}
            onOpenChangeComplete={onOpenChangeComplete}
            onValueChange={preventUnmountOnClose}
          />
          <button data-testid="outside">Outside</button>
        </div>
      ));
      await settle();

      const trigger = screen.getByTestId('trigger-1');
      trigger.focus();
      await settle();
      actionsRef.current?.close();
      await settle();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByTestId('popup-root')).not.toBe(null);

      // The trigger's blur requests another close while the popup is still exiting.
      const outside = screen.getByTestId('outside');
      fireEvent.focusOut(trigger, { relatedTarget: outside });
      outside.focus();
      await tick(100);

      expect(screen.queryByTestId('popup-root')).not.toBe(null);
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false);

      actionsRef.current?.unmount();
      await settle();
      expect(screen.queryByTestId('popup-root')).toBe(null);
      expect(closeCalls(onOpenChangeComplete)).toHaveLength(1);
    });

    it('ignores `unmount` while the popup is open', async () => {
      const actionsRef: { current: NavigationMenuRoot.Actions | null } = { current: null };
      const onOpenChangeComplete = vi.fn();

      render(() => (
        <TestNavigationMenu
          defaultValue="item-1"
          actionsRef={actionsRef}
          onOpenChangeComplete={onOpenChangeComplete}
        />
      ));
      await settle();
      const popup = screen.getByTestId('popup-root');

      actionsRef.current?.unmount();
      await settle();

      expect(screen.getByTestId('popup-root')).toBe(popup);
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false);
      expect(screen.getByTestId('trigger-1')).toHaveAttribute('aria-expanded', 'true');
    });

    it('still unmounts on a later close after `unmount` was called while open', async () => {
      const actionsRef: { current: NavigationMenuRoot.Actions | null } = { current: null };
      const onOpenChangeComplete = vi.fn();
      const [value, setValue] = createSignal<string | null>('item-1');

      render(() => (
        <TestNavigationMenu
          value={value()}
          actionsRef={actionsRef}
          onOpenChangeComplete={onOpenChangeComplete}
        />
      ));
      await settle();

      // A stale exit-animation callback can call `unmount()` after a quick reopen.
      actionsRef.current?.unmount();
      await settle();
      expect(screen.queryByTestId('popup-root')).not.toBe(null);

      setValue(null);
      await tick(100);

      expect(screen.queryByTestId('popup-root')).toBe(null);
      expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false);
    });

    it('unmounts immediately when called while the popup is closing', async () => {
      (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = false;
      const actionsRef: { current: NavigationMenuRoot.Actions | null } = { current: null };
      const [value, setValue] = createSignal<string | null>('item-1');

      render(() => (
        <TestNavigationMenu
          value={value()}
          actionsRef={actionsRef}
          onValueChange={preventUnmountOnClose}
        />
      ));
      await settle();

      const popupRoot = screen.getByTestId('popup-root');
      // A closing animation that never finishes on its own.
      Object.defineProperty(popupRoot, 'getAnimations', {
        value: () => [{ finished: new Promise(() => {}), playState: 'running' }],
        configurable: true,
      });

      setValue(null);
      await tick(100);

      expect(popupRoot).toHaveAttribute('data-ending-style');

      actionsRef.current?.unmount();
      await settle();

      expect(screen.queryByTestId('popup-root')).toBe(null);
    });
  });

  describe('keyboard navigation', () => {
    it('moves focus between triggers with arrow keys and opens with ArrowDown', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger1 = screen.getByTestId('trigger-1');
      const trigger2 = screen.getByTestId('trigger-2');

      trigger1.focus();
      await settle();
      expect(trigger1).toHaveFocus();

      fireEvent.keyDown(trigger1, { key: 'ArrowRight' });
      await settle();
      expect(trigger2).toHaveFocus();

      fireEvent.keyDown(trigger2, { key: 'ArrowLeft' });
      await settle();
      expect(trigger1).toHaveFocus();

      fireEvent.keyDown(trigger1, { key: 'ArrowDown' });
      await tick(100);

      expect(trigger1).toHaveAttribute('aria-expanded', 'true');
      expect(screen.queryByTestId('popup-1')).not.toBe(null);
    });

    it('does not emit a duplicate onValueChange when switching items via keyboard', async () => {
      const onValueChange = vi.fn();
      render(() => <TestNavigationMenu onValueChange={onValueChange} />);
      await settle();
      const trigger1 = screen.getByTestId('trigger-1');
      const trigger2 = screen.getByTestId('trigger-2');

      fireEvent.click(trigger1);
      await settle();
      expect(onValueChange.mock.calls.length).toBe(1);
      expect(onValueChange.mock.lastCall?.[0]).toBe('item-1');

      trigger1.focus();
      await settle();
      fireEvent.keyDown(trigger1, { key: 'ArrowRight' });
      await settle();
      expect(trigger2).toHaveFocus();
      expect(onValueChange.mock.calls.filter((call) => call[0] === 'item-2')).toHaveLength(0);

      fireEvent.keyDown(trigger2, { key: 'ArrowDown' });
      await tick(100);

      expect(onValueChange.mock.calls.filter((call) => call[0] === 'item-2')).toHaveLength(1);
      expect(trigger2).toHaveAttribute('aria-expanded', 'true');
    });
  });

  describe('aria wiring', () => {
    it('sets aria-expanded and aria-controls on the active trigger', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).not.toHaveAttribute('aria-controls');

      fireEvent.click(trigger);
      await settle();

      const popupRoot = screen.getByTestId('popup-root');
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(trigger).toHaveAttribute('aria-controls', popupRoot.id);
    });
  });

  describe('transition data attributes', () => {
    it('applies data-open to the popup parts while open', async () => {
      render(() => <TestNavigationMenu />);
      await settle();
      const trigger = screen.getByTestId('trigger-1');

      fireEvent.click(trigger);
      await tick(100);

      expect(screen.getByTestId('popup-root')).toHaveAttribute('data-open');
      expect(screen.getByTestId('popup-1')).toHaveAttribute('data-open');
      expect(trigger).toHaveAttribute('data-popup-open');

      fireEvent.keyDown(trigger, { key: 'Escape' });
      await tick(100);

      expect(trigger).not.toHaveAttribute('data-popup-open');
    });
  });

  describeConformance(
    (props) => <NavigationMenu.Root {...props} />,
    () => ({
      refInstanceof: window.HTMLElement,
      render(node) {
        return render(node);
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();
  

  describe('tabbing', () => {
    it('closes after tabbing out of arbitrary tabbable content', async () => {
      const { user } = await renderUpstream(() => (
        <div>
          <NavigationMenu.Root>
            <NavigationMenu.List>
              <NavigationMenu.Item value="item">
                <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <button>Action</button>
                </NavigationMenu.Content>
              </NavigationMenu.Item>
            </NavigationMenu.List>
            <NavigationMenu.Portal>
              <NavigationMenu.Positioner>
                <NavigationMenu.Popup data-testid="popup">
                  <NavigationMenu.Viewport />
                </NavigationMenu.Popup>
              </NavigationMenu.Positioner>
            </NavigationMenu.Portal>
          </NavigationMenu.Root>
          <button>After menu</button>
        </div>
      ));

      const trigger = screen.getByText('Trigger');
      await act(async () => trigger.focus());
      fireEvent.click(trigger);
      await flushMicrotasks();

      await user.tab();
      expect(screen.getByText('Action')).toHaveFocus();

      await user.tab();
      expect(screen.getByText('After menu')).toHaveFocus();
      expect(screen.queryByTestId('popup')).toBe(null);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  

    it('returns focus to the trigger when no viewport focus guard is rendered', async () => {
      await renderUpstream(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item value="item">
              <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
              <NavigationMenu.Content>Content</NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner>
              <NavigationMenu.Popup>Popup</NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      ));

      const trigger = screen.getByText('Trigger');
      await act(async () => trigger.focus());
      fireEvent.click(trigger);
      await flushMicrotasks();

      const guards = trigger.parentElement?.querySelectorAll('[data-base-ui-focus-guard]');
      const afterTriggerGuard = guards?.[1] as HTMLElement;
      await act(async () => afterTriggerGuard.focus());

      expect(trigger).toHaveFocus();
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });
  
});

  

  describe('nested menus', () => {
    describe('inline nested viewport', () => {
      it('adds popup-open data attributes to the active icon', async () => {
        await renderUpstream(() => (
          <NavigationMenu.Root defaultValue="item-1">
            <NavigationMenu.List>
              <NavigationMenu.Item value="item-1">
                <NavigationMenu.Trigger>
                  Item 1
                  <NavigationMenu.Icon data-testid="icon-1" />
                </NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Item>
              <NavigationMenu.Item value="item-2">
                <NavigationMenu.Trigger>
                  Item 2
                  <NavigationMenu.Icon data-testid="icon-2" />
                </NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <NavigationMenu.Link href="#link-2">Link 2</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Item>
            </NavigationMenu.List>

            <NavigationMenu.Portal>
              <NavigationMenu.Positioner>
                <NavigationMenu.Popup>
                  <NavigationMenu.Viewport />
                </NavigationMenu.Popup>
              </NavigationMenu.Positioner>
            </NavigationMenu.Portal>
          </NavigationMenu.Root>
        ));

        expect(screen.getByTestId('icon-1')).toHaveAttribute('data-popup-open');
        expect(screen.getByTestId('icon-2')).not.toHaveAttribute('data-popup-open');
      });
    });
  });
});
