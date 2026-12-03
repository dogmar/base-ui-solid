import { createMemo, onSettled, For, createSignal, flush, Show } from 'solid-js';
import { renderWithProps, isJSDOM, createRenderer, act } from '#test-utils';
import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, vi, describe, it } from 'vitest';
import type { CompositeMetadata } from '../list/CompositeList';
import { createRef } from '../../../solid-utils/refs';
import { DirectionProvider } from '../../../direction-provider';
import { CompositeItem } from '../item/CompositeItem';
import { useCompositeListItem } from '../list/useCompositeListItem';
import { CompositeRoot } from './CompositeRoot';
import { gridNavigation } from './gridNavigation';

const threeColsGrid = gridNavigation({ cols: 3 });

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  flush();
}

describe('Composite', () => {
  const { render: renderUpstream } = createRenderer();
  const gridItems = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  function IndexedItem(props: { index: number; active?: boolean; testId: string }) {
    const { ref } = useCompositeListItem({
      get index() {
        return props.index;
      },
    });
    return (
      <div
        ref={ref}
        data-testid={props.testId}
        data-composite-item-active={props.active ? '' : undefined}
      />
    );
  }

  function TestGridItems() {
    return (
      <>
        {gridItems.map((i) => (
          <CompositeItem data-testid={i}>{i}</CompositeItem>
        ))}
      </>
    );
  }

  describe('list', () => {
    it('does not add aria-orientation when orientation is set', async () => {
      const { container } = render(() => (
        <CompositeRoot orientation="horizontal">
          <CompositeItem>1</CompositeItem>
          <CompositeItem>2</CompositeItem>
        </CompositeRoot>
      ));
      await flushMicrotasks();

      expect(container.firstElementChild as HTMLElement).not.toHaveAttribute('aria-orientation');
    });

    it('controlled mode', async () => {
      const [highlightedIndex, setHighlightedIndex] = createSignal(0, { ownedWrite: true });

      render(() => (
        <CompositeRoot
          highlightedIndex={highlightedIndex()}
          onHighlightedIndexChange={setHighlightedIndex}
        >
          <CompositeItem data-testid="1">1</CompositeItem>
          <CompositeItem data-testid="2">2</CompositeItem>
          <CompositeItem data-testid="3">3</CompositeItem>
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item1 = screen.getByTestId('1');
      const item2 = screen.getByTestId('2');
      const item3 = screen.getByTestId('3');

      item1.focus();
      await flushMicrotasks();

      expect(item1).toHaveAttribute('tabindex', '0');

      fireEvent.keyDown(item1, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(item2).toHaveAttribute('tabindex', '0');
      expect(item2).toHaveFocus();

      fireEvent.keyDown(item2, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(item3).toHaveAttribute('tabindex', '0');
      expect(item3).toHaveFocus();

      fireEvent.keyDown(item3, { key: 'ArrowUp' });
      await flushMicrotasks();

      expect(item2).toHaveAttribute('tabindex', '0');
      expect(item2).toHaveFocus();

      fireEvent.keyDown(item2, { key: 'ArrowUp' });
      await flushMicrotasks();

      expect(item1).toHaveAttribute('tabindex', '0');
      expect(item1).toHaveFocus();
    });

    it('uncontrolled mode', async () => {
      render(() => (
        <CompositeRoot>
          <CompositeItem data-testid="1">1</CompositeItem>
          <CompositeItem data-testid="2">2</CompositeItem>
          <CompositeItem data-testid="3">3</CompositeItem>
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item1 = screen.getByTestId('1');
      const item2 = screen.getByTestId('2');
      const item3 = screen.getByTestId('3');

      item1.focus();
      await flushMicrotasks();

      fireEvent.keyDown(item1, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(item2).toHaveAttribute('tabindex', '0');
      expect(item2).toHaveFocus();

      fireEvent.keyDown(item2, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(item3).toHaveAttribute('tabindex', '0');
      expect(item3).toHaveFocus();

      fireEvent.keyDown(item3, { key: 'ArrowUp' });
      await flushMicrotasks();

      expect(item2).toHaveAttribute('tabindex', '0');
      expect(item2).toHaveFocus();

      fireEvent.keyDown(item2, { key: 'ArrowUp' });
      await flushMicrotasks();

      expect(item1).toHaveAttribute('tabindex', '0');
      expect(item1).toHaveFocus();
    });

    it('uses an active item explicit index as the initial highlighted index', async () => {
      const onHighlightedIndexChange = vi.fn();

      render(() => (
        <CompositeRoot highlightedIndex={0} onHighlightedIndexChange={onHighlightedIndexChange}>
          <IndexedItem testId="two" index={2} active />
          <IndexedItem testId="zero" index={0} />
          <IndexedItem testId="one" index={1} />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      expect(onHighlightedIndexChange).toHaveBeenCalledWith(2);
    });

    it.each([
      { orientation: 'horizontal' as const, key: 'ArrowRight', prevented: true },
      { orientation: 'horizontal' as const, key: 'ArrowDown', prevented: false },
      { orientation: 'vertical' as const, key: 'ArrowDown', prevented: true },
      { orientation: 'vertical' as const, key: 'ArrowRight', prevented: false },
      { orientation: 'both' as const, key: 'ArrowRight', prevented: true },
      { orientation: 'both' as const, key: 'ArrowDown', prevented: true },
    ])(
      'sets default prevention to $prevented for $key with $orientation orientation',
      async ({ orientation, key, prevented }) => {
        render(() => (
          <CompositeRoot orientation={orientation}>
            <CompositeItem data-testid="1">1</CompositeItem>
            <CompositeItem data-testid="2">2</CompositeItem>
          </CompositeRoot>
        ));
        await flushMicrotasks();

        const item1 = screen.getByTestId('1');
        item1.focus();
        await flushMicrotasks();

        const allowed = fireEvent.keyDown(item1, { key });
        await flushMicrotasks();

        expect(allowed).toBe(!prevented);
      },
    );

    describe('Home and End keys', () => {
      it('Home key moves focus to the first item', async () => {
        render(() => (
          <CompositeRoot enableHomeAndEndKeys>
            <CompositeItem data-testid="1">1</CompositeItem>
            <CompositeItem data-testid="2">2</CompositeItem>
            <CompositeItem data-testid="3">3</CompositeItem>
          </CompositeRoot>
        ));
        await flushMicrotasks();

        const item1 = screen.getByTestId('1');
        const item3 = screen.getByTestId('3');

        item3.focus();
        await flushMicrotasks();

        fireEvent.keyDown(item3, { key: 'Home' });
        await flushMicrotasks();

        expect(item1).toHaveAttribute('tabindex', '0');
        expect(item1).toHaveFocus();
      });

      it('End key moves focus to the last item', async () => {
        render(() => (
          <CompositeRoot enableHomeAndEndKeys>
            <CompositeItem data-testid="1">1</CompositeItem>
            <CompositeItem data-testid="2">2</CompositeItem>
            <CompositeItem data-testid="3">3</CompositeItem>
          </CompositeRoot>
        ));
        await flushMicrotasks();

        const item1 = screen.getByTestId('1');
        const item3 = screen.getByTestId('3');

        item1.focus();
        await flushMicrotasks();

        fireEvent.keyDown(item1, { key: 'End' });
        await flushMicrotasks();

        expect(item3).toHaveAttribute('tabindex', '0');
        expect(item3).toHaveFocus();
      });
    });

    it('calls onLoop and uses its return value', async () => {
      const onLoop = vi.fn(
        (
          _event: KeyboardEvent,
          _prevIndex: number,
          _nextIndex: number,
          _elementsRef: { current: Array<HTMLElement | null> },
        ) => 1,
      );

      render(() => (
        <CompositeRoot onLoop={onLoop}>
          <TestGridItems />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      screen.getByTestId('9').focus();
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('9'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(onLoop).toHaveBeenCalledOnce();

      const [event, prevIndex, nextIndex, elementsRef] = onLoop.mock.calls[0]!;
      expect(event.key).toBe('ArrowDown');
      expect(prevIndex).toBe(8);
      expect(nextIndex).toBe(0);
      expect(elementsRef.current[8]).toBe(screen.getByTestId('9'));
      expect(screen.getByTestId('2')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('2')).toHaveFocus();
    });

    it('does not loop or call onLoop when loopFocus is disabled', async () => {
      const onLoop = vi.fn(
        (
          _event: KeyboardEvent,
          _prevIndex: number,
          nextIndex: number,
          _elementsRef: { current: Array<HTMLElement | null> },
        ) => nextIndex,
      );

      render(() => (
        <CompositeRoot loopFocus={false} onLoop={onLoop}>
          <TestGridItems />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      screen.getByTestId('9').focus();
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('9'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(onLoop).not.toHaveBeenCalled();
      expect(screen.getByTestId('9')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('9')).toHaveFocus();
    });

    describe('rtl', () => {
      it('horizontal orientation', async () => {
        render(() => (
          <div dir="rtl">
            <DirectionProvider direction="rtl">
              <CompositeRoot orientation="horizontal">
                <CompositeItem data-testid="1">1</CompositeItem>
                <CompositeItem data-testid="2">2</CompositeItem>
                <CompositeItem data-testid="3">3</CompositeItem>
              </CompositeRoot>
            </DirectionProvider>
          </div>
        ));
        await flushMicrotasks();

        const item1 = screen.getByTestId('1');
        const item2 = screen.getByTestId('2');
        const item3 = screen.getByTestId('3');

        item1.focus();
        await flushMicrotasks();

        fireEvent.keyDown(item1, { key: 'ArrowDown' });
        await flushMicrotasks();

        fireEvent.keyDown(item1, { key: 'ArrowLeft' });
        await flushMicrotasks();

        expect(item2).toHaveAttribute('tabindex', '0');
        expect(item2).toHaveFocus();

        fireEvent.keyDown(item2, { key: 'ArrowLeft' });
        await flushMicrotasks();

        expect(item3).toHaveAttribute('tabindex', '0');
        expect(item3).toHaveFocus();

        fireEvent.keyDown(item3, { key: 'ArrowRight' });
        await flushMicrotasks();

        expect(item2).toHaveAttribute('tabindex', '0');
        expect(item2).toHaveFocus();

        fireEvent.keyDown(item2, { key: 'ArrowRight' });
        await flushMicrotasks();

        expect(item1).toHaveAttribute('tabindex', '0');
        expect(item1).toHaveFocus();

        // loop backward
        fireEvent.keyDown(item1, { key: 'ArrowRight' });
        await flushMicrotasks();

        expect(item3).toHaveAttribute('tabindex', '0');
        expect(item3).toHaveFocus();
      });

      it('both horizontal and vertical orientation', async () => {
        render(() => (
          <div dir="rtl">
            <DirectionProvider direction="rtl">
              <CompositeRoot orientation="both">
                <CompositeItem data-testid="1">1</CompositeItem>
                <CompositeItem data-testid="2">2</CompositeItem>
                <CompositeItem data-testid="3">3</CompositeItem>
              </CompositeRoot>
            </DirectionProvider>
          </div>
        ));
        await flushMicrotasks();

        const item1 = screen.getByTestId('1');
        const item2 = screen.getByTestId('2');
        const item3 = screen.getByTestId('3');

        item1.focus();
        await flushMicrotasks();

        fireEvent.keyDown(item1, { key: 'ArrowLeft' });
        await flushMicrotasks();

        expect(item2).toHaveAttribute('tabindex', '0');
        expect(item2).toHaveFocus();

        fireEvent.keyDown(item2, { key: 'ArrowLeft' });
        await flushMicrotasks();

        expect(item3).toHaveAttribute('tabindex', '0');
        expect(item3).toHaveFocus();

        fireEvent.keyDown(item3, { key: 'ArrowRight' });
        await flushMicrotasks();

        expect(item2).toHaveAttribute('tabindex', '0');
        expect(item2).toHaveFocus();

        fireEvent.keyDown(item2, { key: 'ArrowRight' });
        await flushMicrotasks();

        expect(item1).toHaveAttribute('tabindex', '0');
        expect(item1).toHaveFocus();

        fireEvent.keyDown(item1, { key: 'ArrowDown' });
        await flushMicrotasks();

        expect(item2).toHaveAttribute('tabindex', '0');
        expect(item2).toHaveFocus();

        fireEvent.keyDown(item2, { key: 'ArrowDown' });
        await flushMicrotasks();

        expect(item3).toHaveAttribute('tabindex', '0');
        expect(item3).toHaveFocus();
      });
    });

    it('keeps native input behavior when the composed path starts inside a retargeted host', async () => {
      await renderUpstream(() => (
        <CompositeRoot orientation="horizontal">
          <CompositeItem data-testid="1">1</CompositeItem>
          <div data-testid="host" />
          <CompositeItem data-testid="2">2</CompositeItem>
        </CompositeRoot>
      ));

      const item1 = screen.getByTestId('1');
      const item2 = screen.getByTestId('2');
      const host = screen.getByTestId('host');
      const input = document.createElement('input');
      host.attachShadow({ mode: 'open' }).append(input);

      input.type = 'text';
      input.value = 'abcd';
      input.setSelectionRange(2, 2);

      fireEvent.focusIn(input, { bubbles: true, composed: true });

      // Focusing a native input within a composite selects the whole value so
      // the first arrow key returns control to the textbox before moving focus.
      expect(input.selectionStart).toBe(0);
      expect(input.selectionEnd).toBe(4);

      act(() => item1.focus());

      input.setSelectionRange(1, 1);

      const keyDownEvent = new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      fireEvent(input, keyDownEvent);
      await flushMicrotasks();

      expect(item1).toHaveFocus();
      expect(item2).not.toHaveFocus();
    });

    // Solid receives native events. The shadow-root case above exercises real browser retargeting.
    it.todo('keeps native input behavior when the native target differs from the synthetic target');

    it.skipIf(isJSDOM)('updates the order of items', async () => {
      function App(props: { items: string[] }) {
        return (
          <CompositeRoot>
            <For each={props.items}>
              {(item) => <CompositeItem data-testid={item}>{item}</CompositeItem>}
            </For>
          </CompositeRoot>
        );
      }
      const { user, setProps } = await renderWithProps(renderUpstream, App, {
        items: ['1', '2', '3'],
      });
      await setProps({ items: ['1', '3', '2'] });

      const item1 = screen.getByTestId('1');
      const item3 = screen.getByTestId('3');

      act(() => item1.focus());
      await user.keyboard('{ArrowDown}');
      expect(item3).toHaveFocus();
    });

    it.skipIf(isJSDOM)(
      'updates the order of items when their containers are reordered',
      async () => {
        function App(props: { groups: string[] }) {
          return (
            <CompositeRoot>
              <For each={props.groups}>
                {(group) => (
                  <div role="group">
                    <CompositeItem data-testid={group}>{group}</CompositeItem>
                  </div>
                )}
              </For>
            </CompositeRoot>
          );
        }
        // StrictMode masks the bug: it re-runs the item registration effects when
        // the containers move, which re-sorts the indices even without the fix.
        const { user, setProps } = await renderWithProps(renderUpstream, App, {
          groups: ['a', 'b', 'c'],
        });
        await setProps({ groups: ['b', 'a', 'c'] });

        const itemA = screen.getByTestId('a');
        const itemB = screen.getByTestId('b');

        // The re-sort commits asynchronously (MutationObserver); once it does,
        // the roving tab stop (highlighted index 0) belongs to the first item in
        // the new DOM order.
        await waitFor(() => {
          expect(itemB).toHaveAttribute('tabindex', '0');
        });

        act(() => itemB.focus());
        await user.keyboard('{ArrowDown}');
        expect(itemA).toHaveFocus();
      },
    );
  });

  describe('grid', () => {
    it('prevents default for grid navigation outside the configured orientation', async () => {
      render(() => (
        <CompositeRoot grid={threeColsGrid} orientation="horizontal">
          <TestGridItems />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item1 = screen.getByTestId('1');
      item1.focus();
      await flushMicrotasks();

      const allowed = fireEvent.keyDown(item1, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(allowed).toBe(false);
    });

    it('uniform 1x1 items', async () => {
      render(() => (
        <CompositeRoot grid={threeColsGrid} enableHomeAndEndKeys>
          <TestGridItems />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      screen.getByTestId('1').focus();
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('1'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('4')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('4')).toHaveFocus();

      fireEvent.keyDown(screen.getByTestId('4'), { key: 'ArrowRight' });
      await flushMicrotasks();

      expect(screen.getByTestId('5')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('5')).toHaveFocus();

      fireEvent.keyDown(screen.getByTestId('5'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('8')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('8')).toHaveFocus();

      fireEvent.keyDown(screen.getByTestId('8'), { key: 'ArrowLeft' });
      await flushMicrotasks();

      expect(screen.getByTestId('7')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('7')).toHaveFocus();

      fireEvent.keyDown(screen.getByTestId('7'), { key: 'ArrowUp' });
      await flushMicrotasks();

      expect(screen.getByTestId('4')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('4')).toHaveFocus();

      fireEvent.keyDown(screen.getByTestId('4'), { key: 'ArrowLeft' });
      await flushMicrotasks();

      expect(screen.getByTestId('6')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('6')).toHaveFocus();

      screen.getByTestId('9').focus();
      await flushMicrotasks();

      expect(screen.getByTestId('9')).toHaveAttribute('tabindex', '0');

      fireEvent.keyDown(screen.getByTestId('9'), { key: 'Home' });
      await flushMicrotasks();

      expect(screen.getByTestId('1')).toHaveAttribute('tabindex', '0');

      fireEvent.keyDown(screen.getByTestId('1'), { key: 'End' });
      await flushMicrotasks();

      expect(screen.getByTestId('9')).toHaveAttribute('tabindex', '0');
    });

    it('calls onLoop while navigating through grid cells', async () => {
      const onLoop = vi.fn(
        (
          _event: KeyboardEvent,
          _prevIndex: number,
          _nextIndex: number,
          _elementsRef: { current: Array<HTMLElement | null> },
        ) => 4,
      );

      render(() => (
        <CompositeRoot grid={threeColsGrid} onLoop={onLoop}>
          <TestGridItems />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      screen.getByTestId('6').focus();
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('6'), { key: 'ArrowRight' });
      await flushMicrotasks();

      expect(onLoop).toHaveBeenCalledOnce();

      const [event, prevIndex, nextIndex, elementsRef] = onLoop.mock.calls[0]!;
      expect(event.key).toBe('ArrowRight');
      expect(prevIndex).toBe(5);
      expect(nextIndex).toBe(3);
      expect(elementsRef.current[5]).toBe(screen.getByTestId('6'));
      expect(screen.getByTestId('5')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('5')).toHaveFocus();
    });

    it('calls onLoop when looping vertically between rows', async () => {
      const onLoop = vi.fn(
        (
          _event: KeyboardEvent,
          _prevIndex: number,
          nextIndex: number,
          _elementsRef: { current: Array<HTMLElement | null> },
        ) => nextIndex,
      );

      render(() => (
        <CompositeRoot grid={threeColsGrid} onLoop={onLoop}>
          <TestGridItems />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      screen.getByTestId('9').focus();
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('9'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(onLoop).toHaveBeenCalledTimes(1);

      const [downEvent, downPrevIndex, downNextIndex] = onLoop.mock.calls[0]!;
      expect(downEvent.key).toBe('ArrowDown');
      expect(downPrevIndex).toBe(8);
      expect(downNextIndex).toBe(2);
      expect(screen.getByTestId('3')).toHaveFocus();

      fireEvent.keyDown(screen.getByTestId('3'), { key: 'ArrowUp' });
      await flushMicrotasks();

      expect(onLoop).toHaveBeenCalledTimes(2);

      const [upEvent, upPrevIndex, upNextIndex] = onLoop.mock.calls[1]!;
      expect(upEvent.key).toBe('ArrowUp');
      expect(upPrevIndex).toBe(2);
      expect(upNextIndex).toBe(8);
      expect(screen.getByTestId('9')).toHaveFocus();
    });

    it('stays on the current item when onLoop returns prevIndex', async () => {
      const onLoop = vi.fn(
        (
          _event: KeyboardEvent,
          prevIndex: number,
          _nextIndex: number,
          _elementsRef: { current: Array<HTMLElement | null> },
        ) => prevIndex,
      );

      render(() => (
        <CompositeRoot grid={threeColsGrid} orientation="horizontal" onLoop={onLoop}>
          <TestGridItems />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      screen.getByTestId('9').focus();
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('9'), { key: 'ArrowRight' });
      await flushMicrotasks();

      expect(onLoop).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('9')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('9')).toHaveFocus();

      fireEvent.keyDown(screen.getByTestId('9'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(onLoop).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('9')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('9')).toHaveFocus();
    });

    it('does not loop or call onLoop when loopFocus is disabled', async () => {
      const onLoop = vi.fn(
        (
          _event: KeyboardEvent,
          _prevIndex: number,
          nextIndex: number,
          _elementsRef: { current: Array<HTMLElement | null> },
        ) => nextIndex,
      );

      render(() => (
        <CompositeRoot grid={threeColsGrid} loopFocus={false} onLoop={onLoop}>
          <TestGridItems />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      screen.getByTestId('9').focus();
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('9'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('9')).toHaveFocus();

      fireEvent.keyDown(screen.getByTestId('9'), { key: 'ArrowRight' });
      await flushMicrotasks();

      expect(onLoop).not.toHaveBeenCalled();
      expect(screen.getByTestId('9')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('9')).toHaveFocus();
    });

    it('skips disabled indices', async () => {
      render(() => (
        <CompositeRoot grid={threeColsGrid} disabledIndices={[4]}>
          <TestGridItems />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      screen.getByTestId('2').focus();
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('2'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('8')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('8')).toHaveFocus();
    });

    it('packs items into earlier gaps when dense', async () => {
      render(() => (
        <CompositeRoot
          grid={gridNavigation({
            cols: 2,
            dense: true,
            itemSizes: [
              { width: 1, height: 1 },
              { width: 2, height: 1 },
              { width: 1, height: 1 },
            ],
          })}
        >
          <CompositeItem data-testid="1">1</CompositeItem>
          <CompositeItem data-testid="2">2</CompositeItem>
          <CompositeItem data-testid="3">3</CompositeItem>
        </CompositeRoot>
      ));
      await flushMicrotasks();

      // Item 2 is too wide for the first row, so dense packing backfills
      // item 3 into the gap next to item 1. Without `dense`, that cell stays
      // empty and item 3 is placed below item 2.
      screen.getByTestId('1').focus();
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('1'), { key: 'ArrowRight' });
      await flushMicrotasks();

      expect(screen.getByTestId('3')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('3')).toHaveFocus();

      fireEvent.keyDown(screen.getByTestId('3'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('2')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('2')).toHaveFocus();
    });

    describe('rtl', () => {
      it('horizontal orientation', async () => {
        render(() => (
          <div dir="rtl">
            <DirectionProvider direction="rtl">
              <CompositeRoot grid={threeColsGrid} orientation="horizontal" enableHomeAndEndKeys>
                <TestGridItems />
              </CompositeRoot>
            </DirectionProvider>
          </div>
        ));
        await flushMicrotasks();

        screen.getByTestId('1').focus();
        await flushMicrotasks();

        fireEvent.keyDown(screen.getByTestId('1'), { key: 'ArrowLeft' });
        await flushMicrotasks();

        expect(screen.getByTestId('2')).toHaveAttribute('tabindex', '0');
        expect(screen.getByTestId('2')).toHaveFocus();

        fireEvent.keyDown(screen.getByTestId('2'), { key: 'ArrowLeft' });
        await flushMicrotasks();

        expect(screen.getByTestId('3')).toHaveAttribute('tabindex', '0');
        expect(screen.getByTestId('3')).toHaveFocus();

        fireEvent.keyDown(screen.getByTestId('3'), { key: 'ArrowLeft' });
        await flushMicrotasks();

        expect(screen.getByTestId('4')).toHaveAttribute('tabindex', '0');
        expect(screen.getByTestId('4')).toHaveFocus();

        fireEvent.keyDown(screen.getByTestId('4'), { key: 'ArrowLeft' });
        await flushMicrotasks();

        expect(screen.getByTestId('5')).toHaveAttribute('tabindex', '0');
        expect(screen.getByTestId('5')).toHaveFocus();

        fireEvent.keyDown(screen.getByTestId('5'), { key: 'Home' });
        await flushMicrotasks();

        expect(screen.getByTestId('1')).toHaveAttribute('tabindex', '0');

        fireEvent.keyDown(screen.getByTestId('1'), { key: 'End' });
        await flushMicrotasks();

        expect(screen.getByTestId('9')).toHaveAttribute('tabindex', '0');
      });

      it('both horizontal and vertical orientation', async () => {
        render(() => (
          <div dir="rtl">
            <DirectionProvider direction="rtl">
              <CompositeRoot grid={threeColsGrid} orientation="both" enableHomeAndEndKeys>
                <TestGridItems />
              </CompositeRoot>
            </DirectionProvider>
          </div>
        ));
        await flushMicrotasks();

        screen.getByTestId('1').focus();
        await flushMicrotasks();

        fireEvent.keyDown(screen.getByTestId('1'), { key: 'ArrowDown' });
        await flushMicrotasks();

        expect(screen.getByTestId('4')).toHaveAttribute('tabindex', '0');
        expect(screen.getByTestId('4')).toHaveFocus();

        fireEvent.keyDown(screen.getByTestId('4'), { key: 'ArrowLeft' });
        await flushMicrotasks();

        expect(screen.getByTestId('5')).toHaveAttribute('tabindex', '0');
        expect(screen.getByTestId('5')).toHaveFocus();

        fireEvent.keyDown(screen.getByTestId('5'), { key: 'ArrowDown' });
        await flushMicrotasks();

        expect(screen.getByTestId('8')).toHaveAttribute('tabindex', '0');
        expect(screen.getByTestId('8')).toHaveFocus();

        fireEvent.keyDown(screen.getByTestId('8'), { key: 'ArrowRight' });
        await flushMicrotasks();

        expect(screen.getByTestId('7')).toHaveAttribute('tabindex', '0');
        expect(screen.getByTestId('7')).toHaveFocus();

        fireEvent.keyDown(screen.getByTestId('7'), { key: 'ArrowUp' });
        await flushMicrotasks();

        expect(screen.getByTestId('4')).toHaveAttribute('tabindex', '0');
        expect(screen.getByTestId('4')).toHaveFocus();

        fireEvent.keyDown(screen.getByTestId('4'), { key: 'End' });
        await flushMicrotasks();

        expect(screen.getByTestId('9')).toHaveAttribute('tabindex', '0');

        fireEvent.keyDown(screen.getByTestId('9'), { key: 'Home' });
        await flushMicrotasks();

        expect(screen.getByTestId('1')).toHaveAttribute('tabindex', '0');
      });

      it('uses the forward edge when navigating from a spanning item', async () => {
        render(() => (
          <div dir="rtl">
            <DirectionProvider direction="rtl">
              <CompositeRoot
                grid={gridNavigation({
                  cols: 3,
                  itemSizes: [
                    { width: 1, height: 1 },
                    { width: 2, height: 1 },
                    { width: 1, height: 1 },
                  ],
                })}
                orientation="both"
              >
                <CompositeItem data-testid="1">1</CompositeItem>
                <CompositeItem data-testid="2">2</CompositeItem>
                <CompositeItem data-testid="3">3</CompositeItem>
              </CompositeRoot>
            </DirectionProvider>
          </div>
        ));
        await flushMicrotasks();

        screen.getByTestId('2').focus();
        await flushMicrotasks();

        fireEvent.keyDown(screen.getByTestId('2'), { key: 'ArrowLeft' });
        await flushMicrotasks();

        expect(screen.getByTestId('1')).toHaveAttribute('tabindex', '0');
        expect(screen.getByTestId('1')).toHaveFocus();
      });
    });
  });

  describe('prop: disabledIndices', () => {
    it('moves the initial tab stop to the first enabled item when the default item is disabled', async () => {
      render(() => (
        <CompositeRoot disabledIndices={[0]}>
          <CompositeItem data-testid="1" />
          <CompositeItem data-testid="2" />
          <CompositeItem data-testid="3" />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('1')).toHaveAttribute('tabindex', '-1');
      expect(screen.getByTestId('2')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('3')).toHaveAttribute('tabindex', '-1');
    });

    it('keeps the initial tab stop when all items are disabled', async () => {
      render(() => (
        <CompositeRoot disabledIndices={[0, 1]}>
          <CompositeItem data-testid="1" />
          <CompositeItem data-testid="2" />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('1')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('2')).toHaveAttribute('tabindex', '-1');
    });

    it('disables navigating item when their index is included', async () => {
      const [highlightedIndex, setHighlightedIndex] = createSignal(0, { ownedWrite: true });

      render(() => (
        <CompositeRoot
          highlightedIndex={highlightedIndex()}
          onHighlightedIndexChange={setHighlightedIndex}
          disabledIndices={[1]}
        >
          <CompositeItem data-testid="1" />
          <CompositeItem data-testid="2" />
          <CompositeItem data-testid="3" />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item1 = screen.getByTestId('1');
      const item3 = screen.getByTestId('3');

      item1.focus();
      await flushMicrotasks();

      fireEvent.keyDown(item1, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(item3).toHaveAttribute('tabindex', '0');
      expect(item3).toHaveFocus();

      fireEvent.keyDown(item3, { key: 'ArrowUp' });
      await flushMicrotasks();

      expect(item1).toHaveAttribute('tabindex', '0');
      expect(item1).toHaveFocus();
    });

    it('allows navigating items disabled in the DOM when their index is excluded', async () => {
      const [highlightedIndex, setHighlightedIndex] = createSignal(0, { ownedWrite: true });

      render(() => (
        <CompositeRoot
          highlightedIndex={highlightedIndex()}
          onHighlightedIndexChange={setHighlightedIndex}
          disabledIndices={[]}
        >
          <CompositeItem
            data-testid="1"
            data-disabled=""
            aria-disabled="true"
            render={(props) => <span {...props} />}
          />
          <CompositeItem
            data-testid="2"
            data-disabled=""
            aria-disabled="true"
            render={(props) => <span {...props} />}
          />
          <CompositeItem
            data-testid="3"
            data-disabled=""
            aria-disabled="true"
            render={(props) => <span {...props} />}
          />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item1 = screen.getByTestId('1');
      const item2 = screen.getByTestId('2');
      const item3 = screen.getByTestId('3');

      item1.focus();
      await flushMicrotasks();

      fireEvent.keyDown(item1, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(item2).toHaveAttribute('tabindex', '0');
      expect(item2).toHaveFocus();

      fireEvent.keyDown(item2, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(item3).toHaveAttribute('tabindex', '0');
      expect(item3).toHaveFocus();

      fireEvent.keyDown(item3, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(item1).toHaveAttribute('tabindex', '0');
      expect(item1).toHaveFocus();

      fireEvent.keyDown(item1, { key: 'ArrowUp' });
      await flushMicrotasks();

      expect(item3).toHaveAttribute('tabindex', '0');
      expect(item3).toHaveFocus();
    });
  });

  describe('item removal', () => {
    it('keeps the tab stop on the highlighted item when an earlier item is removed', async () => {
      const [showFirst, setShowFirst] = createSignal(true, { ownedWrite: true });

      render(() => (
        <CompositeRoot>
          <Show when={showFirst()}>
            <CompositeItem data-testid="1" />
          </Show>
          <CompositeItem data-testid="2" />
          <CompositeItem data-testid="3" />
          <CompositeItem data-testid="4" />
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item1 = screen.getByTestId('1');
      item1.focus();
      await flushMicrotasks();

      fireEvent.keyDown(item1, { key: 'ArrowDown' });
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('2'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('3')).toHaveAttribute('tabindex', '0');

      setShowFirst(false);
      await flushMicrotasks();

      expect(screen.getByTestId('3')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('2')).toHaveAttribute('tabindex', '-1');
      expect(screen.getByTestId('4')).toHaveAttribute('tabindex', '-1');

      // navigation continues from the item that holds the tab stop
      fireEvent.keyDown(screen.getByTestId('3'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('4')).toHaveFocus();
    });

    it('moves the tab stop back into range when the highlighted item is removed', async () => {
      const [showLast, setShowLast] = createSignal(true, { ownedWrite: true });

      render(() => (
        <CompositeRoot>
          <CompositeItem data-testid="1" />
          <CompositeItem data-testid="2" />
          <Show when={showLast()}>
            <CompositeItem data-testid="3" />
          </Show>
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item1 = screen.getByTestId('1');
      item1.focus();
      await flushMicrotasks();

      fireEvent.keyDown(item1, { key: 'ArrowDown' });
      await flushMicrotasks();

      fireEvent.keyDown(screen.getByTestId('2'), { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('3')).toHaveAttribute('tabindex', '0');

      setShowLast(false);
      await flushMicrotasks();

      expect(screen.getByTestId('1')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('2')).toHaveAttribute('tabindex', '-1');
    });

    it('moves the tab stop to the active item when the highlighted item is removed', async () => {
      const [showLast, setShowLast] = createSignal(true, { ownedWrite: true });

      render(() => (
        <CompositeRoot>
          <CompositeItem data-testid="1" />
          <CompositeItem data-testid="2" />
          <CompositeItem data-testid="3" data-composite-item-active="" />
          <Show when={showLast()}>
            <CompositeItem data-testid="4" />
          </Show>
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item3 = screen.getByTestId('3');
      expect(item3).toHaveAttribute('tabindex', '0');

      item3.focus();
      await flushMicrotasks();

      fireEvent.keyDown(item3, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('4')).toHaveAttribute('tabindex', '0');

      setShowLast(false);
      await flushMicrotasks();

      expect(screen.getByTestId('1')).toHaveAttribute('tabindex', '-1');
      expect(screen.getByTestId('3')).toHaveAttribute('tabindex', '0');
    });

    it('skips items that cannot hold the tab stop', async () => {
      const [showLast, setShowLast] = createSignal(true, { ownedWrite: true });

      render(() => (
        <CompositeRoot>
          <CompositeItem data-testid="1" style={{ display: 'none' }} />
          <CompositeItem data-testid="2" aria-disabled="true" />
          <CompositeItem data-testid="3" />
          <Show when={showLast()}>
            <CompositeItem data-testid="4" />
          </Show>
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item3 = screen.getByTestId('3');
      expect(item3).toHaveAttribute('tabindex', '0');

      item3.focus();
      await flushMicrotasks();

      fireEvent.keyDown(item3, { key: 'ArrowDown' });
      await flushMicrotasks();

      expect(screen.getByTestId('4')).toHaveAttribute('tabindex', '0');

      setShowLast(false);
      await flushMicrotasks();

      expect(screen.getByTestId('1')).toHaveAttribute('tabindex', '-1');
      expect(screen.getByTestId('2')).toHaveAttribute('tabindex', '-1');
      expect(screen.getByTestId('3')).toHaveAttribute('tabindex', '0');
    });

    it('keeps the tab stop in range when no item can hold it', async () => {
      const [showLast, setShowLast] = createSignal(true, { ownedWrite: true });

      render(() => (
        <CompositeRoot>
          <CompositeItem data-testid="1" aria-disabled="true" />
          <CompositeItem data-testid="2" aria-disabled="true" />
          <Show when={showLast()}>
            <CompositeItem data-testid="3" />
          </Show>
        </CompositeRoot>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('3')).toHaveAttribute('tabindex', '0');

      setShowLast(false);
      await flushMicrotasks();

      expect(screen.getByTestId('1')).toHaveAttribute('tabindex', '0');
      expect(screen.getByTestId('2')).toHaveAttribute('tabindex', '-1');
    });
  });

  describe('prop: modifierKeys', () => {
    it('prevents arrow key navigation when any modifier key is pressed by default', async () => {
      render(() => (
        <CompositeRoot>
          <CompositeItem data-testid="1">1</CompositeItem>
          <CompositeItem data-testid="2">2</CompositeItem>
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item1 = screen.getByTestId('1');

      item1.focus();
      await flushMicrotasks();

      expect(item1).toHaveFocus();

      fireEvent.keyDown(item1, { key: 'ArrowDown', shiftKey: true });
      await flushMicrotasks();
      expect(item1).toHaveFocus();

      fireEvent.keyDown(item1, { key: 'ArrowDown', ctrlKey: true });
      await flushMicrotasks();
      expect(item1).toHaveFocus();

      fireEvent.keyDown(item1, { key: 'ArrowDown', altKey: true });
      await flushMicrotasks();
      expect(item1).toHaveFocus();

      fireEvent.keyDown(item1, { key: 'ArrowDown', metaKey: true });
      await flushMicrotasks();
      expect(item1).toHaveFocus();
    });

    it('specifies allowed modifier keys that do not prevent arrow key navigation when pressed', async () => {
      render(() => (
        <CompositeRoot modifierKeys={['Alt', 'Meta']}>
          <CompositeItem data-testid="1">1</CompositeItem>
          <CompositeItem data-testid="2">2</CompositeItem>
          <CompositeItem data-testid="3">3</CompositeItem>
        </CompositeRoot>
      ));
      await flushMicrotasks();

      const item1 = screen.getByTestId('1');
      const item2 = screen.getByTestId('2');
      const item3 = screen.getByTestId('3');

      item1.focus();
      await flushMicrotasks();

      expect(item1).toHaveFocus();

      fireEvent.keyDown(item1, { key: 'ArrowDown', shiftKey: true });
      await flushMicrotasks();
      expect(item1).toHaveFocus();

      fireEvent.keyDown(item1, { key: 'ArrowDown', ctrlKey: true });
      await flushMicrotasks();
      expect(item1).toHaveFocus();

      fireEvent.keyDown(item1, { key: 'ArrowDown', altKey: true });
      await flushMicrotasks();
      expect(item2).toHaveFocus();

      fireEvent.keyDown(item2, { key: 'ArrowDown', metaKey: true });
      await flushMicrotasks();
      expect(item3).toHaveFocus();
    });
  });

  describe('tab stop', () => {
    function FocusedInMountEffect() {
      const second = createRef<HTMLButtonElement>(null);
      onSettled(() => second.current?.focus());
      return (
        <>
          <button type="button">Before</button>
          <CompositeRoot>
            <CompositeItem tag="button">First</CompositeItem>
            <CompositeItem tag="button" refs={[second]}>
              Second
            </CompositeItem>
          </CompositeRoot>
        </>
      );
    }

    it.each([
      { name: 'in a mount effect', element: () => <FocusedInMountEffect /> },
      {
        name: 'with autoFocus',
        element: () => (
          <>
            <button type="button">Before</button>
            <CompositeRoot>
              <CompositeItem tag="button">First</CompositeItem>
              <CompositeItem
                tag="button"
                ref={(node: HTMLButtonElement | null) => {
                  if (node) {
                    queueMicrotask(() => node.focus());
                  }
                }}
              >
                Second
              </CompositeItem>
            </CompositeRoot>
          </>
        ),
      },
    ])('keeps the tab stop on an item focused $name', async ({ element }) => {
      const { user } = await renderUpstream(element);

      const second = screen.getByRole('button', { name: 'Second' });
      expect(second).toHaveFocus();
      expect(second).toHaveAttribute('tabindex', '0');

      screen.getByRole('button', { name: 'Before' }).focus();
      await user.keyboard('[Tab]');
      expect(second).toHaveFocus();
    });

    it('moves the tab stop to an item that mounts later with autoFocus', async () => {
      function App(props: { showSecond: boolean }) {
        return (
          <>
            <button type="button">Before</button>
            <CompositeRoot>
              <CompositeItem tag="button">First</CompositeItem>
              {props.showSecond && (
                <CompositeItem
                  tag="button"
                  ref={(node: HTMLButtonElement | null) => {
                    if (node) {
                      queueMicrotask(() => node.focus());
                    }
                  }}
                >
                  Second
                </CompositeItem>
              )}
            </CompositeRoot>
          </>
        );
      }

      const { setProps, user } = await renderWithProps(renderUpstream, App, { showSecond: false });
      expect(screen.getByRole('button', { name: 'First' })).toHaveAttribute('tabindex', '0');

      await setProps({ showSecond: true });

      const second = screen.getByRole('button', { name: 'Second' });
      expect(second).toHaveFocus();
      expect(second).toHaveAttribute('tabindex', '0');
      expect(screen.getByRole('button', { name: 'First' })).toHaveAttribute('tabindex', '-1');

      screen.getByRole('button', { name: 'Before' }).focus();
      await user.keyboard('[Tab]');
      expect(second).toHaveFocus();
    });
  });
});

interface NestedItemMetadata {
  disabled: boolean;
  focusableWhenDisabled: boolean;
}

const FOCUSABLE_DISABLED: NestedItemMetadata = {
  disabled: true,
  focusableWhenDisabled: true,
};

const UNFOCUSABLE_DISABLED: NestedItemMetadata = {
  disabled: true,
  focusableWhenDisabled: false,
};

function NestedItemsRoot() {
  const [itemMap, setItemMap] = createSignal(
    new Map<Node, CompositeMetadata<NestedItemMetadata>>(),
  );
  const disabledIndices = createMemo(() => {
    const output: number[] = [];

    itemMap().forEach((metadata) => {
      if (metadata.disabled && !metadata.focusableWhenDisabled) {
        output.push(metadata.index);
      }
    });

    return output;
  });

  return (
    <CompositeRoot
      orientation="horizontal"
      disabledIndices={disabledIndices()}
      onMapChange={setItemMap}
    >
      <CompositeItem tag="button" metadata={FOCUSABLE_DISABLED} data-testid="first" />
      <CompositeItem
        tag="button"
        data-testid="second"
        render={(props) => (
          <CompositeItem
            tag="button"
            metadata={UNFOCUSABLE_DISABLED}
            props={[props]}
            ref={props.ref}
          />
        )}
        metadata={FOCUSABLE_DISABLED}
      />
      <CompositeItem
        tag="button"
        data-testid="third"
        render={(props) => (
          <CompositeItem
            tag="button"
            metadata={UNFOCUSABLE_DISABLED}
            props={[props]}
            ref={props.ref}
          />
        )}
        metadata={FOCUSABLE_DISABLED}
      />
    </CompositeRoot>
  );
}

function DynamicNestedRoot(props: { onMapChange: (map: Map<Node, any>) => void }) {
  const [revision, setRevision] = createSignal(0);

  return (
    <>
      <button type="button" onClick={() => setRevision((value) => value + 1)}>
        Update inner
      </button>
      <CompositeRoot orientation="horizontal" onMapChange={props.onMapChange}>
        <CompositeItem
          tag="button"
          data-testid="shared"
          render={(attrs) => (
            <CompositeItem
              tag="button"
              metadata={{ ...UNFOCUSABLE_DISABLED, revision: revision() }}
              props={[attrs]}
              ref={attrs.ref}
            />
          )}
          metadata={FOCUSABLE_DISABLED}
        />
      </CompositeRoot>
    </>
  );
}

// Solid has no StrictMode mount replay.
describe.each([false])('nested Composite items (strict: %s)', () => {
  const { render: renderUpstream } = createRenderer();

  it('keeps outer metadata and focus navigation when items share a DOM node', async () => {
    const { user } = await renderUpstream(() => <NestedItemsRoot />);
    const first = screen.getByTestId('first');
    const second = screen.getByTestId('second');
    const third = screen.getByTestId('third');

    await user.tab();
    expect(first).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    await waitFor(() => {
      expect(second).toHaveFocus();
    });

    await user.keyboard('{ArrowRight}');
    await waitFor(() => {
      expect(third).toHaveFocus();
    });
  });

  it('keeps the outer registration when only the inner item updates', async () => {
    const onMapChange = vi.fn();
    const { user } = await renderUpstream(() => <DynamicNestedRoot onMapChange={onMapChange} />);
    const shared = screen.getByTestId('shared');
    const publishedMetadata = () =>
      (onMapChange.mock.lastCall?.[0] as Map<Node, NestedItemMetadata>)?.get(shared);

    // Both items register the same node; the outer ref attaches last and owns the entry.
    expect(publishedMetadata()).toMatchObject({ focusableWhenDisabled: true });

    // Updating only the inner item must not hand it ownership. Registration precedence comes
    // from ref attachment order, so the inner item cannot republish on its own.
    await user.click(screen.getByRole('button', { name: 'Update inner' }));

    expect(publishedMetadata()).toMatchObject({ focusableWhenDisabled: true });
  });
});
