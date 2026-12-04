import { act, createRenderer, renderWithProps } from '#test-utils';
import {
  For,
  Loading,
  createContext,
  createEffect,
  createMemo,
  useContext,
  onCleanup,
  createSignal,
  flush,
  Show,
} from 'solid-js';
import { Portal } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import { expect, vi, describe, it } from 'vitest';
import { render, screen, waitFor } from '@solidjs/testing-library';
import { CompositeListItems } from '../../../../test/hydration/fixtures';
import { createHydrationContainer } from '../../../../test/hydration/createContainer';
import { useMergedRefs, createRef } from '../../../solid-utils/refs';
import { useCompositeListContext, CompositeListContext } from './CompositeListContext';
import { CompositeListModel } from './CompositeListModel';
import { useCompositeList, CompositeList } from './CompositeList';
import { useCompositeListItem } from './useCompositeListItem';
import { CompositeListItemAttachedContext } from './CompositeListItemAttachedContext';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  flush();
}

describe('<CompositeList />', () => {
  const { render: renderUpstream } = createRenderer();
  describe('prop: elementsRef', () => {
    function Item(props: { label?: string; index?: number }) {
      const { ref, index } = useCompositeListItem({
        get index() {
          return props.index;
        },
        get label() {
          return props.label;
        },
      });
      return (
        <div ref={ref} data-testid={props.label} data-index={props.label ? index() : undefined}>
          {props.label}
        </div>
      );
    }

    it('cleans up refs on unmount', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const labelsRef = {
        current: [] as Array<string | null>,
      };
      const { unmount } = render(() => (
        <CompositeList elementsRef={elementsRef} labelsRef={labelsRef}>
          <Item label="a" />
          <Item label="b" />
          <Item label="c" />
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(elementsRef.current).toHaveLength(3);
      expect(labelsRef.current).toHaveLength(3);

      unmount();
      expect(elementsRef.current).toHaveLength(0);
      expect(labelsRef.current).toHaveLength(0);
    });

    it('only publishes maps that are aligned with the element registry', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const snapshots: Array<{
        elements: Array<HTMLElement | null>;
        mapElements: Element[];
      }> = [];

      const [items, setItems] = createSignal(['a', 'b', 'c'], { ownedWrite: true });

      render(() => (
        <CompositeList
          elementsRef={elementsRef}
          onMapChange={(map) => {
            snapshots.push({
              elements: [...elementsRef.current],
              mapElements: Array.from(map.keys()) as Element[],
            });
          }}
        >
          {items().map((item) => (
            <Item label={item} />
          ))}
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(snapshots).toHaveLength(1);

      setItems(['a', 'b', 'c', 'd']);
      await flushMicrotasks();

      snapshots.forEach((snapshot) => {
        expect(snapshot.elements).toEqual(snapshot.mapElements);
      });
      expect(snapshots.at(-1)!.mapElements).toHaveLength(4);
    });

    it('registers explicitly indexed items in their index-addressed slots', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const onMapChange = vi.fn();

      render(() => (
        <CompositeList elementsRef={elementsRef} onMapChange={onMapChange}>
          <Item label="two" index={2} />
          <Item label="zero" index={0} />
          <Item label="one" index={1} />
        </CompositeList>
      ));
      await flushMicrotasks();

      const map = onMapChange.mock.lastCall?.[0] as Map<Element, { index: number }>;
      expect(Array.from(map.values(), (metadata) => metadata.index)).toEqual([0, 1, 2]);
      expect(elementsRef.current).toEqual([
        screen.getByTestId('zero'),
        screen.getByTestId('one'),
        screen.getByTestId('two'),
      ]);
    });

    it('reserves explicit slots when assigning automatic indexes', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      render(() => (
        <CompositeList elementsRef={elementsRef}>
          <Item label="automatic one" />
          <Item label="explicit zero" index={0} />
          <Item label="automatic two" />
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(elementsRef.current).toEqual([
        screen.getByTestId('explicit zero'),
        screen.getByTestId('automatic one'),
        screen.getByTestId('automatic two'),
      ]);
      expect(screen.getByTestId('automatic one')).toHaveAttribute('data-index', '1');
      expect(screen.getByTestId('automatic two')).toHaveAttribute('data-index', '2');
    });

    it('does not consume an index guess for an explicitly indexed item', async () => {
      const baselineElementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      const initialIndexes: Record<string, number> = {};

      function GuessedItem(props: { label: string; index?: number }) {
        const { ref, index } = useCompositeListItem({
          guess: true,
          get index() {
            return props.index;
          },
        });
        initialIndexes[props.label] = index();
        return <div ref={ref} data-testid={props.label} />;
      }

      render(() => (
        <>
          <CompositeList elementsRef={baselineElementsRef}>
            <GuessedItem label="baseline automatic" />
          </CompositeList>
          <CompositeList elementsRef={elementsRef}>
            <GuessedItem label="explicit" index={1} />
            <GuessedItem label="automatic" />
          </CompositeList>
        </>
      ));
      await flushMicrotasks();

      expect(initialIndexes.automatic).toBe(initialIndexes['baseline automatic']);
      expect(elementsRef.current[0]).toBe(screen.getByTestId('automatic'));
      expect(elementsRef.current[1]).toBe(screen.getByTestId('explicit'));
    });

    it('does not register negative explicit indexes', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      render(() => (
        <CompositeList elementsRef={elementsRef}>
          <Item label="item" index={-1} />
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(elementsRef.current).toHaveLength(0);
      expect(Object.hasOwn(elementsRef.current, '-1')).toBe(false);
    });

    it('updates refs when an item mounts from a nested state update', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      const [showItem, setShowItem] = createSignal(false, { ownedWrite: true });

      function DeepSection() {
        return (
          <Show when={showItem()}>
            <Item label="nested" />
          </Show>
        );
      }

      render(() => (
        <CompositeList elementsRef={elementsRef}>
          <Item label="first" />
          <DeepSection />
          <Item label="last" />
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(elementsRef.current).toHaveLength(2);

      setShowItem(true);
      await flushMicrotasks();

      expect(elementsRef.current).toEqual([
        screen.getByTestId('first'),
        screen.getByTestId('nested'),
        screen.getByTestId('last'),
      ]);
    });

    it('updates refs when an item unmounts from a nested state update', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const onMapChange = vi.fn();

      const [showItem, setShowItem] = createSignal(true, { ownedWrite: true });

      render(() => (
        <CompositeList elementsRef={elementsRef} onMapChange={onMapChange}>
          <Item label="first" />
          <Show when={showItem()}>
            <Item label="nested" />
          </Show>
          <Item label="last" />
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(elementsRef.current).toHaveLength(3);

      setShowItem(false);
      await flushMicrotasks();

      expect(elementsRef.current).toEqual([
        screen.getByTestId('first'),
        screen.getByTestId('last'),
      ]);
      const map = onMapChange.mock.lastCall?.[0] as Map<Element, unknown>;
      expect(Array.from(map.keys())).toEqual([
        screen.getByTestId('first'),
        screen.getByTestId('last'),
      ]);
      expect(screen.getByTestId('last')).toHaveAttribute('data-index', '1');
    });

    it('assigns correct guessed indexes during the first render', async () => {
      const renderCounts: Record<string, number> = { a: 0, b: 0, c: 0 };
      const initialIndexes: Record<string, number> = {};

      function GuessedItem(props: { label: string }) {
        const { ref, index } = useCompositeListItem({ guess: true });
        renderCounts[props.label] += 1;
        if (!(props.label in initialIndexes)) {
          initialIndexes[props.label] = index();
        }
        return <div ref={ref} data-testid={props.label} data-index={index()} />;
      }

      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      render(() => (
        <CompositeList elementsRef={elementsRef}>
          <GuessedItem label="a" />
          <GuessedItem label="b" />
          <GuessedItem label="c" />
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(initialIndexes).toEqual({ a: 0, b: 1, c: 2 });
      expect(renderCounts).toEqual({ a: 1, b: 1, c: 1 });
      expect(elementsRef.current).toEqual([
        screen.getByTestId('a'),
        screen.getByTestId('b'),
        screen.getByTestId('c'),
      ]);
    });

    it('re-registers an item when its explicit index changes or is removed', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      const [explicitIndex, setExplicitIndex] = createSignal<number | undefined>(0, {
        ownedWrite: true,
      });

      function TrackedItem() {
        const { ref, index } = useCompositeListItem({
          guess: true,
          get index() {
            return explicitIndex();
          },
        });
        return <div ref={ref} data-testid="tracked" data-index={index()} />;
      }

      render(() => (
        <CompositeList elementsRef={elementsRef}>
          <TrackedItem />
        </CompositeList>
      ));
      await flushMicrotasks();

      const tracked = screen.getByTestId('tracked');
      expect(tracked).toHaveAttribute('data-index', '0');
      expect(elementsRef.current[0]).toBe(tracked);

      setExplicitIndex(2);
      await flushMicrotasks();

      expect(screen.getByTestId('tracked')).toHaveAttribute('data-index', '2');
      expect(Object.hasOwn(elementsRef.current, 0)).toBe(false);
      expect(elementsRef.current[2]).toBe(tracked);

      setExplicitIndex(undefined);
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('tracked')).toHaveAttribute('data-index', '0');
      });
      expect(elementsRef.current).toEqual([tracked]);
    });

    it('excludes items detached outside React from the registry', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const onMapChange = vi.fn();

      const [extra, setExtra] = createSignal(false, { ownedWrite: true });

      render(() => (
        <CompositeList elementsRef={elementsRef} onMapChange={onMapChange}>
          <div>
            <Item label="a" />
            <Item label="b" />
            <Item label="c" />
          </div>
          <Show when={extra()}>
            <Item label="d" />
          </Show>
        </CompositeList>
      ));
      await flushMicrotasks();

      // Detaching a registered item outside the framework never fires its ref
      // callback, so it stays registered while disconnected.
      // `compareDocumentPosition` is meaningless for it, and leaving it in
      // would scramble the order of every other item.
      const detached = screen.getByTestId('b');
      detached.remove();

      setExtra(true);
      await flushMicrotasks();

      expect(elementsRef.current).toEqual([
        screen.getByTestId('a'),
        screen.getByTestId('c'),
        screen.getByTestId('d'),
      ]);
      const map = onMapChange.mock.lastCall?.[0] as Map<Element, unknown>;
      expect(Array.from(map.keys())).toEqual([
        screen.getByTestId('a'),
        screen.getByTestId('c'),
        screen.getByTestId('d'),
      ]);
    });

    it('updates indexes when a leaf item moves outside React', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      render(() => (
        <CompositeList elementsRef={elementsRef}>
          <div data-testid="container">
            <Item label="a" />
            <Item label="b" />
            <Item label="c" />
          </div>
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('a')).toHaveAttribute('data-index', '0');

      const container = screen.getByTestId('container');
      container.appendChild(screen.getByTestId('a'));

      await waitFor(() => {
        expect(screen.getByTestId('a')).toHaveAttribute('data-index', '2');
      });
      expect(screen.getByTestId('b')).toHaveAttribute('data-index', '0');
      expect(screen.getByTestId('c')).toHaveAttribute('data-index', '1');
      expect(elementsRef.current).toEqual([
        screen.getByTestId('b'),
        screen.getByTestId('c'),
        screen.getByTestId('a'),
      ]);
    });

    it('observes each shared mutation root once', async () => {
      const observe = vi.spyOn(MutationObserver.prototype, 'observe');
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      render(() => (
        <CompositeList elementsRef={elementsRef}>
          <div data-testid="list">
            <Item label="a" />
            <Item label="b" />
            <Item label="c" />
          </div>
        </CompositeList>
      ));
      await flushMicrotasks();

      const observedRoots = observe.mock.calls.map(([root]) => root);
      observe.mockRestore();
      expect(observedRoots).toEqual([screen.getByTestId('list')]);
    });

    it('ignores mutations for unrelated leaf nodes', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const onMapChange = vi.fn();

      render(() => (
        <CompositeList elementsRef={elementsRef} onMapChange={onMapChange}>
          <div data-testid="list">
            <Item label="a" />
            <span data-testid="badge" />
            <Item label="b" />
          </div>
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('b')).toHaveAttribute('data-index', '1');
      onMapChange.mockClear();

      screen.getByTestId('badge').remove();
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByTestId('badge')).toBe(null);
      });
      expect(onMapChange).not.toHaveBeenCalled();
    });

    it('keeps refs populated for items whose guessed index is already correct', async () => {
      function GuessedItem(props: { label: string }) {
        const { ref } = useCompositeListItem({ guess: true, label: props.label });
        return (
          <div ref={ref} data-testid={props.label}>
            {props.label}
          </div>
        );
      }

      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const labelsRef = {
        current: [] as Array<string | null>,
      };

      await renderUpstream(() => (
        <CompositeList elementsRef={elementsRef} labelsRef={labelsRef}>
          <GuessedItem label="a" />
          <GuessedItem label="b" />
          <GuessedItem label="c" />
        </CompositeList>
      ));

      // A React 18 Strict Mode effect replay empties the arrays without reattaching refs
      // when every guessed index is already correct. The list must repopulate them itself.
      await waitFor(() => {
        expect(elementsRef.current[0]).toBe(screen.getByTestId('a'));
      });
      expect(elementsRef.current[1]).toBe(screen.getByTestId('b'));
      expect(elementsRef.current[2]).toBe(screen.getByTestId('c'));
      expect(labelsRef.current).toEqual(['a', 'b', 'c']);
    });

    it.each([
      { name: 'an automatic owner', ownerIndex: undefined, expected: '1' },
      { name: 'an explicitly indexed owner', ownerIndex: 3, expected: '3' },
    ])('gives every item sharing a node its index with $name', async ({ ownerIndex, expected }) => {
      function InnerItem(props: { outerIndex: number; ref: (node: HTMLElement | null) => void }) {
        const { ref, index } = useCompositeListItem();
        // The outer ref attaches last, so the outer item owns the node's registration.
        return (
          <div
            ref={useMergedRefs(ref, props.ref)}
            data-testid="shared"
            data-inner-index={index()}
            data-outer-index={props.outerIndex}
          />
        );
      }

      function OuterItem(props: { index?: number }) {
        const { ref, index } = useCompositeListItem({
          get index() {
            return props.index;
          },
        });
        return <InnerItem ref={ref} outerIndex={index()} />;
      }

      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      await renderUpstream(() => (
        <CompositeList elementsRef={elementsRef}>
          <Item label="first" />
          <OuterItem index={ownerIndex} />
        </CompositeList>
      ));

      const shared = screen.getByTestId('shared');
      expect(elementsRef.current[Number(expected)]).toBe(shared);
      expect(shared).toHaveAttribute('data-outer-index', expected);
      expect(shared).toHaveAttribute('data-inner-index', expected);
    });

    it('syncs replacement refs without publishing an unchanged map', async () => {
      const firstElementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const secondElementsRef = {
        current: [null, null] as Array<HTMLElement | null>,
      };
      const firstLabelsRef = {
        current: [] as Array<string | null>,
      };
      const secondLabelsRef = {
        current: [null, null] as Array<string | null>,
      };
      const onMapChange = vi.fn();

      function UnstableRefItem() {
        const internalRef = createRef<HTMLElement | null>(null);
        const { ref } = useCompositeListItem({ label: 'item' });

        return <div ref={useMergedRefs(ref, internalRef)} data-testid="item" />;
      }

      function App() {
        const [useSecondRef, setUseSecondRef] = createSignal(false, { ownedWrite: true });
        return (
          <CompositeList
            elementsRef={useSecondRef() ? secondElementsRef : firstElementsRef}
            labelsRef={useSecondRef() ? secondLabelsRef : firstLabelsRef}
            onMapChange={onMapChange}
          >
            <button type="button" onClick={() => setUseSecondRef(true)}>
              Replace ref
            </button>
            <UnstableRefItem />
          </CompositeList>
        );
      }

      const { user } = await renderUpstream(() => <App />);
      const item = screen.getByTestId('item');
      expect(firstElementsRef.current).toEqual([item]);
      expect(firstLabelsRef.current).toEqual(['item']);
      onMapChange.mockClear();

      await user.click(screen.getByRole('button', { name: 'Replace ref' }));

      expect(firstElementsRef.current).toEqual([]);
      expect(firstLabelsRef.current).toEqual([]);
      expect(secondElementsRef.current).toEqual([item]);
      expect(secondLabelsRef.current).toEqual(['item']);
      expect(onMapChange).not.toHaveBeenCalled();
    });

    it('registers a replacement render target', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      function SwitchingItem() {
        const [useButton, setUseButton] = createSignal(false, { ownedWrite: true });
        const { ref } = useCompositeListItem();

        return (
          <>
            <button type="button" onClick={() => setUseButton(true)}>
              Replace target
            </button>
            {useButton() ? (
              <button ref={ref} data-testid="item" type="button">
                item
              </button>
            ) : (
              <div ref={ref} data-testid="item">
                item
              </div>
            )}
          </>
        );
      }

      const { user } = await renderUpstream(() => (
        <CompositeList elementsRef={elementsRef}>
          <SwitchingItem />
        </CompositeList>
      ));
      const initialItem = screen.getByTestId('item');

      await user.click(screen.getByRole('button', { name: 'Replace target' }));

      const replacementItem = screen.getByTestId('item');
      expect(replacementItem).not.toBe(initialItem);
      expect(initialItem.isConnected).toBe(false);
      expect(elementsRef.current).toEqual([replacementItem]);
    });

    it('keeps syncing refs after replacing items under Strict Mode', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      let hideItem: () => void = () => {};

      function HideableItem(props: { label: string }) {
        const [hidden, setHidden] = createSignal(false, { ownedWrite: true });
        hideItem = () => setHidden(true);
        return (
          <Show when={!hidden()}>
            <Item label={props.label} />
          </Show>
        );
      }

      function App() {
        const [labels, setLabels] = createSignal(['a', 'b'], { ownedWrite: true });
        return (
          <>
            <button type="button" onClick={() => setLabels(['c', 'd'])}>
              Replace
            </button>
            <CompositeList elementsRef={elementsRef}>
              <For each={labels()}>{(label) => <HideableItem label={label} />}</For>
            </CompositeList>
          </>
        );
      }

      // Upstream also runs this replacement under React Strict Mode.
      const { user } = await renderUpstream(() => <App />);

      await user.click(screen.getByRole('button', { name: 'Replace' }));

      expect(elementsRef.current).toEqual([screen.getByTestId('c'), screen.getByTestId('d')]);

      // The item hides itself without re-rendering the list.
      await act(async () => {
        hideItem();
      });

      expect(elementsRef.current).toEqual([screen.getByTestId('c')]);
    });

    it('resolves an automatic index when the equivalent explicit index is removed', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      function App(props: { index?: number }) {
        return (
          <CompositeList elementsRef={elementsRef}>
            <Item label="indexed" index={props.index} />
          </CompositeList>
        );
      }

      const { setProps } = await renderWithProps<Parameters<typeof App>[0]>(renderUpstream, App, {
        index: 0,
      });
      await setProps({ index: undefined });

      await waitFor(() => {
        expect(screen.getByTestId('indexed')).toHaveAttribute('data-index', '0');
      });
    });

    it('does not detach item refs when an index shifts', async () => {
      const refCalls: Array<HTMLElement | null> = [];

      function TrackedItem() {
        const { ref, index } = useCompositeListItem();
        const trackingRef = (node: HTMLElement | null) => {
          refCalls.push(node);
          ref(node);
        };
        return <div ref={trackingRef} data-testid="tracked" data-index={index()} />;
      }

      function App(props: { items: string[] }) {
        const elementsRef = createRef<Array<HTMLElement | null>>([]);
        return (
          <CompositeList elementsRef={elementsRef}>
            <For each={props.items}>
              {(item) => (item === 'tracked' ? <TrackedItem /> : <Item label={item} />)}
            </For>
          </CompositeList>
        );
      }

      // Strict Mode replays initial refs; production behavior is what the
      // stability contract targets.
      const { setProps } = await renderWithProps<Parameters<typeof App>[0]>(renderUpstream, App, {
        items: ['tracked'],
      });
      const tracked = screen.getByTestId('tracked');
      expect(refCalls).toEqual([tracked]);

      await setProps({ items: ['before', 'tracked'] });
      await waitFor(() => {
        expect(screen.getByTestId('tracked')).toHaveAttribute('data-index', '1');
      });
      expect(refCalls).toEqual([tracked]);
    });

    it('skips detached items while verifying order after a move', async () => {
      function App() {
        const elementsRef = createRef<Array<HTMLElement | null>>([]);
        return (
          <CompositeList elementsRef={elementsRef}>
            <div data-testid="list">
              <Item label="a" />
              <Item label="b" />
              <Item label="c" />
            </div>
          </CompositeList>
        );
      }

      await renderUpstream(() => <App />);

      const list = screen.getByTestId('list');
      const a = screen.getByTestId('a');
      const c = screen.getByTestId('c');

      // One batch that both detaches a registered item and moves another. The move makes the
      // observer verify order, and the verification walks the detached item, which no longer
      // has a meaningful document position.
      screen.getByTestId('b').remove();
      list.insertBefore(c, a);

      await waitFor(() => {
        expect(screen.getByTestId('c')).toHaveAttribute('data-index', '0');
      });
      expect(screen.getByTestId('a')).toHaveAttribute('data-index', '1');
    });

    it('updates the registry when a mounted item stops rendering an element', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      function VanishingItem() {
        // Starts with no element at all, so the item registers nothing until it renders one.
        const [hidden, setHidden] = createSignal(true, { ownedWrite: true });
        const { ref, index } = useCompositeListItem({
          get label() {
            return hidden() ? 'hidden' : 'shown';
          },
        });
        return (
          <>
            <button type="button" onClick={() => setHidden((value) => !value)}>
              Toggle element
            </button>
            {!hidden() && (
              <div ref={ref} data-testid="vanishing" data-index={index()}>
                vanishing
              </div>
            )}
          </>
        );
      }

      const { user } = await renderUpstream(() => (
        <CompositeList elementsRef={elementsRef}>
          <VanishingItem />
          <Item label="tail" />
        </CompositeList>
      ));

      expect(elementsRef.current).toEqual([screen.getByTestId('tail')]);

      await user.click(screen.getByRole('button', { name: 'Toggle element' }));
      expect(elementsRef.current).toHaveLength(2);

      // The item stays mounted and subscribed while its element detaches, so the next
      // publication reaches a subscriber whose node is gone.
      await user.click(screen.getByRole('button', { name: 'Toggle element' }));

      expect(elementsRef.current).toEqual([screen.getByTestId('tail')]);
      expect(screen.getByTestId('tail')).toHaveAttribute('data-index', '0');
    });

    it('keeps the observer when a re-registration leaves the order unchanged', async () => {
      const observe = vi.spyOn(MutationObserver.prototype, 'observe');
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const labelsRef = {
        current: [] as Array<string | null>,
      };

      function RelabelledItem(props: { label: string; testId: string }) {
        const { ref, index } = useCompositeListItem({
          get label() {
            return props.label;
          },
        });
        return <div ref={ref} data-testid={props.testId} data-index={index()} />;
      }

      function App(props: { label: string }) {
        return (
          <CompositeList elementsRef={elementsRef} labelsRef={labelsRef}>
            <div data-testid="list">
              <RelabelledItem testId="a" label={props.label} />
              <RelabelledItem testId="b" label="b" />
            </div>
          </CompositeList>
        );
      }

      const { setProps } = await renderWithProps<Parameters<typeof App>[0]>(renderUpstream, App, {
        label: 'before',
      });
      expect(labelsRef.current).toEqual(['before', 'b']);
      expect(observe).toHaveBeenCalledTimes(1);

      // A label change re-registers the item, which is a flush without a reorder.
      await setProps({ label: 'after' });
      expect(labelsRef.current).toEqual(['after', 'b']);
      expect(observe).toHaveBeenCalledTimes(1);

      // The retained observer still catches a later move.
      const list = screen.getByTestId('list');
      list.insertBefore(screen.getByTestId('b'), screen.getByTestId('a'));

      await waitFor(() => {
        expect(screen.getByTestId('b')).toHaveAttribute('data-index', '0');
      });
      observe.mockRestore();
      expect(screen.getByTestId('a')).toHaveAttribute('data-index', '1');
    });

    // React.memo and pending reducer updates count component renders. Solid creates each keyed item once.
    it.todo('does not re-render an item whose index is unchanged when it has pending work');

    it('updates indexes when keyed groups reorder', async () => {
      function App() {
        const [reordered, setReordered] = createSignal(false, { ownedWrite: true });
        const elementsRef = createRef<Array<HTMLElement | null>>([]);
        const labelsRef = createRef<Array<string | null>>([]);
        const groups = () => (reordered() ? ['b', 'a'] : ['a', 'b']);

        return (
          <CompositeList elementsRef={elementsRef} labelsRef={labelsRef}>
            <button type="button" onClick={() => setReordered(true)}>
              Reorder
            </button>
            <div>
              <For each={groups()}>
                {(group) => (
                  <section>
                    <Item label={group} />
                  </section>
                )}
              </For>
            </div>
          </CompositeList>
        );
      }

      // StrictMode masks the bug: it re-runs the item registration effects when
      // the groups move, which re-sorts the indices even without the fix.
      const { user } = await renderUpstream(() => <App />);

      expect(screen.getByTestId('a')).toHaveAttribute('data-index', '0');
      expect(screen.getByTestId('b')).toHaveAttribute('data-index', '1');

      await user.click(screen.getByRole('button', { name: 'Reorder' }));

      await waitFor(() => {
        expect(screen.getByTestId('b')).toHaveAttribute('data-index', '0');
      });
      expect(screen.getByTestId('a')).toHaveAttribute('data-index', '1');
    });

    it('observes reorders after the list grows from one item', async () => {
      function App(props: { items: string[] }) {
        const elementsRef = createRef<Array<HTMLElement | null>>([]);
        return (
          <CompositeList elementsRef={elementsRef}>
            <For each={props.items}>{(item) => <Item label={item} />}</For>
          </CompositeList>
        );
      }

      const { setProps } = await renderWithProps<Parameters<typeof App>[0]>(renderUpstream, App, {
        items: ['a'],
      });
      await setProps({ items: ['a', 'b'] });
      await setProps({ items: ['b', 'a'] });

      await waitFor(() => {
        expect(screen.getByTestId('b')).toHaveAttribute('data-index', '0');
      });
      expect(screen.getByTestId('a')).toHaveAttribute('data-index', '1');
    });

    it('updates indexes when grouped items reorder alongside unrelated mutations', async () => {
      function App() {
        const elementsRef = createRef<Array<HTMLElement | null>>([]);
        const labelsRef = createRef<Array<string | null>>([]);

        return (
          <CompositeList elementsRef={elementsRef} labelsRef={labelsRef}>
            <div data-testid="list">
              <section data-testid="group-a">
                <Item label="a" />
              </section>
              <section data-testid="group-b">
                <Item label="b" />
              </section>
            </div>
          </CompositeList>
        );
      }

      await renderUpstream(() => <App />);

      expect(screen.getByTestId('a')).toHaveAttribute('data-index', '0');
      expect(screen.getByTestId('b')).toHaveAttribute('data-index', '1');

      const list = screen.getByTestId('list');
      const groupA = screen.getByTestId('group-a');
      const groupB = screen.getByTestId('group-b');
      const badge = list.ownerDocument.createElement('span');
      badge.setAttribute('data-testid', 'badge');

      list.insertBefore(groupB, groupA);
      list.appendChild(badge);

      await waitFor(() => {
        expect(screen.getByTestId('b')).toHaveAttribute('data-index', '0');
      });
      expect(screen.getByTestId('a')).toHaveAttribute('data-index', '1');
      expect(screen.getByTestId('badge')).toBeInTheDocument();
    });

    it('registers items that sit across a shadow boundary', async () => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const shadowContainer = document.createElement('div');
      host.attachShadow({ mode: 'open' }).appendChild(shadowContainer);

      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      try {
        // No ancestor can `contain` both items, so the pair has no common root to observe.
        // Registration still has to hold.
        const { unmount } = await renderUpstream(() => (
          <CompositeList elementsRef={elementsRef}>
            <Item label="light" />
            {
              <Portal mount={shadowContainer}>
                <Item label="shadow" />
              </Portal>
            }
          </CompositeList>
        ));

        const shadowItem = shadowContainer.querySelector('[data-testid="shadow"]');
        expect(shadowItem).not.toBe(null);
        expect(elementsRef.current).toHaveLength(2);
        expect(elementsRef.current).toContain(screen.getByTestId('light'));
        expect(elementsRef.current).toContain(shadowItem);

        unmount();
        expect(elementsRef.current).toHaveLength(0);
      } finally {
        host.remove();
      }
    });
  });

  describe('prop: labelsRef', () => {
    function LabelledItem(props: {
      testId: string;
      label?: string | null;
      text?: string;
      useTextRef?: boolean;
    }) {
      const textRef = createRef<HTMLElement>();
      const { ref } = useCompositeListItem({
        get label() {
          return props.label;
        },
        textRef: props.useTextRef ? textRef : undefined,
      });
      return (
        <div ref={ref} data-testid={props.testId}>
          <span
            ref={(el) => {
              textRef.current = el;
            }}
          >
            {props.text}
          </span>
          {props.useTextRef ? '-ignored' : ''}
        </div>
      );
    }

    it('resolves each label source', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const labelsRef = {
        current: [] as Array<string | null>,
      };

      render(() => (
        <CompositeList elementsRef={elementsRef} labelsRef={labelsRef}>
          <LabelledItem testId="explicit" label="explicit label" text="ignored" />
          {/* An explicit `null` means "no label", and must not fall back to the text. */}
          <LabelledItem testId="null-label" label={null} text="not a label" />
          <LabelledItem testId="text-ref" useTextRef text="from text ref" />
          <LabelledItem testId="element-text" text="from element" />
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(labelsRef.current).toEqual(['explicit label', null, 'from text ref', 'from element']);
    });

    it('updates the label of a mounted item', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const labelsRef = {
        current: [] as Array<string | null>,
      };

      const [label, setLabel] = createSignal('before', { ownedWrite: true });

      render(() => (
        <CompositeList elementsRef={elementsRef} labelsRef={labelsRef}>
          <LabelledItem testId="item" label={label()} />
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(labelsRef.current).toEqual(['before']);

      setLabel('after');
      await flushMicrotasks();

      expect(labelsRef.current).toEqual(['after']);
    });

    it('drops label slots for items that unmount', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const labelsRef = {
        current: [] as Array<string | null>,
      };

      function App(props: { items: string[] }) {
        return (
          <CompositeList elementsRef={elementsRef} labelsRef={labelsRef}>
            <For each={props.items}>{(item) => <LabelledItem testId={item} label={item} />}</For>
          </CompositeList>
        );
      }

      const { setProps } = await renderWithProps<Parameters<typeof App>[0]>(renderUpstream, App, {
        items: ['a', 'b', 'c'],
      });
      expect(labelsRef.current).toEqual(['a', 'b', 'c']);

      await setProps({ items: ['a'] });
      expect(labelsRef.current).toEqual(['a']);
    });
  });

  describe('prop: onMapChange', () => {
    it('publishes item metadata alongside the index', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const onMapChange = vi.fn();

      function MetadataItem(props: { testId: string; kind: string }) {
        const metadata = { kind: props.kind };
        const { ref } = useCompositeListItem({ metadata });
        return <div ref={ref} data-testid={props.testId} />;
      }

      render(() => (
        <CompositeList elementsRef={elementsRef} onMapChange={onMapChange}>
          <MetadataItem testId="first" kind="alpha" />
          <MetadataItem testId="second" kind="beta" />
        </CompositeList>
      ));
      await flushMicrotasks();

      const map = onMapChange.mock.lastCall?.[0] as Map<Element, { kind: string; index: number }>;
      expect(map.get(screen.getByTestId('first'))).toEqual({ kind: 'alpha', index: 0 });
      expect(map.get(screen.getByTestId('second'))).toEqual({ kind: 'beta', index: 1 });
    });
  });

  describe('detached items', () => {
    function Item(props: { label: string }) {
      const { ref, index } = useCompositeListItem({
        get label() {
          return props.label;
        },
      });
      return (
        <div ref={ref} data-testid={props.label} data-index={index()}>
          {props.label}
        </div>
      );
    }

    it('leaves a detached item out of the elements, labels and indexes until it attaches', async () => {
      const elementsRef = { current: [] as Array<HTMLElement | null> };
      const labelsRef = { current: [] as Array<string | null> };
      const [attached, setAttached] = createSignal(true);

      render(() => (
        <CompositeList elementsRef={elementsRef} labelsRef={labelsRef}>
          <Item label="a" />
          <CompositeListItemAttachedContext value={{ attached, isAttached: attached }}>
            <Item label="b" />
          </CompositeListItemAttachedContext>
          <Item label="c" />
        </CompositeList>
      ));
      await flushMicrotasks();

      expect(labelsRef.current).toEqual(['a', 'b', 'c']);
      expect(screen.getByTestId('b')).toHaveAttribute('data-index', '1');

      setAttached(false);
      // The index drops in the same update, before the list flushes.
      flush();
      expect(screen.getByTestId('b')).toHaveAttribute('data-index', '-1');
      await flushMicrotasks();

      expect(elementsRef.current).toEqual([screen.getByTestId('a'), screen.getByTestId('c')]);
      expect(labelsRef.current).toEqual(['a', 'c']);
      expect(screen.getByTestId('c')).toHaveAttribute('data-index', '1');

      setAttached(true);
      await flushMicrotasks();

      expect(labelsRef.current).toEqual(['a', 'b', 'c']);
      expect(screen.getByTestId('b')).toHaveAttribute('data-index', '1');
      expect(screen.getByTestId('c')).toHaveAttribute('data-index', '2');
    });
  });

  describe('without a parent list', () => {
    it('renders an item that is not wrapped in a list', async () => {
      function OrphanItem() {
        const { ref, index } = useCompositeListItem();
        return <div ref={ref} data-testid="orphan" data-index={index()} />;
      }

      const { unmount } = render(() => <OrphanItem />);
      await flushMicrotasks();

      // The default context no-ops keep a stray item inert rather than throwing.
      expect(screen.getByTestId('orphan')).toBeInTheDocument();
      expect(screen.getByTestId('orphan')).toHaveAttribute('data-index', '-1');
      expect(() => unmount()).not.toThrow();
    });

    it('keeps items that are not wrapped in a list inert', async () => {
      function OrphanItem(props: { testId: string; guess?: boolean }) {
        const { ref, index } = useCompositeListItem({ guess: props.guess });
        return <div ref={ref} data-testid={props.testId} data-index={index()} />;
      }

      const { unmount } = await renderUpstream(() => (
        <>
          <OrphanItem testId="orphan" />
          <OrphanItem testId="guessing" guess />
          <OrphanItem testId="guessing-again" guess />
        </>
      ));

      // The default context no-ops keep stray items inert rather than throwing, and guesses
      // must not come from a counter shared by every item rendered outside a list.
      expect(screen.getByTestId('orphan')).toHaveAttribute('data-index', '-1');
      expect(screen.getByTestId('guessing')).toHaveAttribute('data-index', '-1');
      expect(screen.getByTestId('guessing-again')).toHaveAttribute('data-index', '-1');
      expect(() => unmount()).not.toThrow();
    });
  });

  describe('Suspense integration', () => {
    it('does not publish an empty registry when an outer boundary repeatedly suspends', async () => {
      function createSuspender() {
        let resolve!: (value: string) => void;
        const promise = new Promise<string>((done) => {
          resolve = done;
        });
        return { promise, resolve };
      }
      const suspenders = [createSuspender(), createSuspender()];
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const labelsRef = {
        current: [] as Array<string | null>,
      };
      const snapshots: Array<{
        elements: Array<HTMLElement | null>;
        labels: Array<string | null>;
        mapElements: Element[];
      }> = [];

      function Item(props: { attempt?: number; label: string }) {
        const { ref, index } = useCompositeListItem({ guess: true, label: props.label });
        const label = createMemo(() =>
          props.attempt != null && props.attempt >= 0
            ? suspenders[props.attempt].promise
            : props.label,
        );
        return (
          <div ref={ref} data-testid={props.label} data-index={index()}>
            {label()}
          </div>
        );
      }

      function App() {
        const [attempt, setAttempt] = createSignal(-1, { ownedWrite: true });
        return (
          <>
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>
              Suspend
            </button>
            <Loading on={attempt()} fallback={<div>Loading</div>}>
              <CompositeList
                elementsRef={elementsRef}
                labelsRef={labelsRef}
                onMapChange={(map) => {
                  snapshots.push({
                    elements: [...elementsRef.current],
                    labels: [...labelsRef.current],
                    mapElements: Array.from(map.keys()),
                  });
                }}
              >
                <Item label="a" />
                <Item label="b" attempt={attempt()} />
                <Item label="c" />
              </CompositeList>
            </Loading>
          </>
        );
      }

      await renderUpstream(() => <App />);

      async function suspendAndResolve(attempt: number) {
        await act(async () => {
          screen.getByRole('button', { name: 'Suspend' }).click();
        });
        await screen.findByText('Loading');

        await act(async () => {
          suspenders[attempt].resolve('b');
          await Promise.resolve();
        });
        await waitFor(() => {
          expect(screen.queryByText('Loading')).toBe(null);
        });

        expect(elementsRef.current).toEqual([
          screen.getByTestId('a'),
          screen.getByTestId('b'),
          screen.getByTestId('c'),
        ]);
        expect(labelsRef.current).toEqual(['a', 'b', 'c']);
        expect(screen.getByTestId('a')).toHaveAttribute('data-index', '0');
        expect(screen.getByTestId('b')).toHaveAttribute('data-index', '1');
        expect(screen.getByTestId('c')).toHaveAttribute('data-index', '2');
      }

      await suspendAndResolve(0);
      await suspendAndResolve(1);

      expect(snapshots.length).toBeGreaterThan(0);
      snapshots.forEach((snapshot) => {
        expect(snapshot.mapElements).toHaveLength(3);
        expect(snapshot.elements).toEqual(snapshot.mapElements);
        expect(snapshot.labels).toEqual(['a', 'b', 'c']);
      });
    });
  });

  describe('server-side rendering', () => {
    // Upstream also hydrates under React Strict Mode.
    it('hydrates a server-rendered list without a mismatch under Strict Mode', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      const container = createHydrationContainer('CompositeListItems');
      expect(screen.getByTestId('a')).toHaveAttribute('data-index', '-1');
      expect(screen.getByTestId('b')).toHaveAttribute('data-index', '-1');

      await renderUpstream(() => <CompositeListItems elementsRef={elementsRef} />, {
        container,
        hydrate: true,
      });

      expect(screen.getByTestId('a')).toHaveAttribute('data-index', '0');
      expect(screen.getByTestId('b')).toHaveAttribute('data-index', '1');
      expect(elementsRef.current).toEqual([screen.getByTestId('a'), screen.getByTestId('b')]);
    });
  });

  describe('useCompositeList', () => {
    it('lets a consumer provide the context itself', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const onMapChange = vi.fn();

      function Item(props: { label: string }) {
        const { ref, index } = useCompositeListItem();
        return <div ref={ref} data-testid={props.label} data-index={index()} />;
      }

      function List(props: { children: JSX.Element }) {
        const context = useCompositeList({ elementsRef, onMapChange });
        return <CompositeListContext value={context}>{props.children}</CompositeListContext>;
      }

      const { unmount } = await renderUpstream(() => (
        <List>
          <Item label="a" />
          <Item label="b" />
        </List>
      ));

      expect(elementsRef.current).toEqual([screen.getByTestId('a'), screen.getByTestId('b')]);
      expect(screen.getByTestId('b')).toHaveAttribute('data-index', '1');
      const map = onMapChange.mock.lastCall?.[0] as Map<Element, { index: number }>;
      expect(Array.from(map.values(), (metadata) => metadata.index)).toEqual([0, 1]);

      unmount();
      expect(elementsRef.current).toHaveLength(0);
    });
  });

  describe('subscribeMapChange', () => {
    it('notifies subscribers before onMapChange', async () => {
      const calls: string[] = [];
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };

      function Subscriber() {
        const { subscribeMapChange } = useCompositeListContext();
        onCleanup(
          subscribeMapChange((map) => {
            calls.push(`subscriber:${map.size}`);
          }),
        );
        return null;
      }

      function Item() {
        const { ref } = useCompositeListItem();
        return <div ref={ref} />;
      }

      await renderUpstream(() => (
        <CompositeList
          elementsRef={elementsRef}
          onMapChange={(map) => {
            calls.push(`onMapChange:${map.size}`);
          }}
        >
          <Subscriber />
          <Item />
          <Item />
        </CompositeList>
      ));

      expect(calls).toEqual(['subscriber:2', 'onMapChange:2']);
    });
  });

  describe('CompositeListModel', () => {
    it('lets an owner drive the list and items register without a provider', async () => {
      const elementsRef = {
        current: [] as Array<HTMLElement | null>,
      };
      const ListContext = createContext<CompositeListModel<unknown> | null>(null);

      function Item(props: { label: string }) {
        const list = useContext(ListContext)!;
        const { ref, index } = useCompositeListItem({ guess: true, list: list.context });
        return <div ref={ref} data-testid={props.label} data-index={index()} />;
      }

      function Owner(props: { children: JSX.Element }) {
        const [revision, setRevision] = createSignal(0, { ownedWrite: true });
        const list = new CompositeListModel<unknown>({
          elementsRef,
          requestFlush: () => setRevision((n) => n + 1),
        });
        createEffect(revision, () => {
          if (list.dirty) {
            list.flush();
          }
        });
        void onCleanup(() => list.dispose());
        return <ListContext value={list}>{props.children}</ListContext>;
      }

      function App(props: { items: string[] }) {
        return (
          <Owner>
            <For each={props.items}>{(item) => <Item label={item} />}</For>
          </Owner>
        );
      }

      const { setProps } = await renderWithProps<Parameters<typeof App>[0]>(renderUpstream, App, {
        items: ['a', 'c'],
      });
      expect(elementsRef.current).toEqual([screen.getByTestId('a'), screen.getByTestId('c')]);

      await setProps({ items: ['a', 'b', 'c'] });

      expect(elementsRef.current).toEqual([
        screen.getByTestId('a'),
        screen.getByTestId('b'),
        screen.getByTestId('c'),
      ]);
      expect(screen.getByTestId('c')).toHaveAttribute('data-index', '2');
    });

    it('assigns the shared index when an inner registration becomes automatic', async () => {
      const onMapChange = vi.fn();
      const [explicitIndex, setExplicitIndex] = createSignal<number | undefined>(3);
      function SharedItem() {
        const inner = useCompositeListItem({
          get index() {
            return explicitIndex();
          },
        });
        const outer = useCompositeListItem({ index: 1 });
        return (
          <div
            data-testid="shared"
            data-index={inner.index()}
            ref={(node) => {
              inner.ref(node);
              outer.ref(node);
            }}
          />
        );
      }

      await renderUpstream(() => (
        <CompositeList elementsRef={{ current: [] }} onMapChange={onMapChange}>
          <SharedItem />
        </CompositeList>
      ));
      const item = screen.getByTestId('shared');
      expect(item).toHaveAttribute('data-index', '3');
      expect(onMapChange.mock.lastCall?.[0].get(item).index).toBe(1);
      onMapChange.mockClear();

      setExplicitIndex(undefined);
      await waitFor(() => expect(item).toHaveAttribute('data-index', '1'));
      expect(onMapChange).not.toHaveBeenCalled();
    });

    it('publishes an empty list once and settles it on later flushes', async () => {
      const onMapChange = vi.fn();

      function Item() {
        const { ref } = useCompositeListItem();
        return <div ref={ref} data-testid="item" />;
      }

      function App(props: {
        elementsRef: { current: Array<HTMLElement | null> };
        withItem: boolean;
      }) {
        return (
          <CompositeList elementsRef={props.elementsRef} onMapChange={onMapChange}>
            {props.withItem && <Item />}
          </CompositeList>
        );
      }

      const { setProps } = await renderWithProps<Parameters<typeof App>[0]>(renderUpstream, App, {
        elementsRef: { current: [] },
        withItem: false,
      });
      expect(onMapChange).toHaveBeenCalledTimes(1);
      expect(onMapChange.mock.lastCall?.[0].size).toBe(0);

      // A replaced ref flushes the list again while it is still empty.
      const elementsRef = { current: [] as Array<HTMLElement | null> };
      await setProps({ elementsRef, withItem: false });
      expect(onMapChange).toHaveBeenCalledTimes(1);

      await setProps({ elementsRef, withItem: true });
      expect(elementsRef.current).toEqual([screen.getByTestId('item')]);

      await setProps({ elementsRef, withItem: false });
      expect(elementsRef.current).toEqual([]);
      expect(onMapChange.mock.lastCall?.[0].size).toBe(0);
      expect(onMapChange).toHaveBeenCalledTimes(3);
    });

    it('empties a replacement ref that arrives with content while the list is empty', async () => {
      function App(props: { elementsRef: { current: Array<HTMLElement | null> } }) {
        return <CompositeList elementsRef={props.elementsRef}>{null}</CompositeList>;
      }

      const { setProps } = await renderWithProps<Parameters<typeof App>[0]>(renderUpstream, App, {
        elementsRef: { current: [] },
      });

      const stale = document.createElement('div');
      const elementsRef = { current: [stale] as Array<HTMLElement | null> };
      await setProps({ elementsRef });

      expect(elementsRef.current).toEqual([]);
    });
  });
});
