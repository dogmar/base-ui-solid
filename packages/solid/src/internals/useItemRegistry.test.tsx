import { describe, expect, it } from 'vitest';
import { createRenderEffect, createSignal, flush, For } from 'solid-js';
import type { Accessor } from 'solid-js';
import { render } from '@solidjs/testing-library';
import { useItemRegistry } from './useItemRegistry';

function Item(props: { id: string; registerItem: (id: string, value: string) => () => void }) {
  createRenderEffect(
    () => props.id,
    (id) => props.registerItem(id, `value-${id}`),
  );
  return null;
}

function setupRegistry(items: Accessor<string[]>) {
  const snapshots: ReadonlyMap<string, string>[] = [];
  function App() {
    const { items: registeredItems, registerItem } = useItemRegistry<string, string>();
    createRenderEffect(registeredItems, (snapshot) => {
      snapshots.push(snapshot);
    });
    return <For each={items()}>{(item) => <Item id={item} registerItem={registerItem} />}</For>;
  }
  render(() => <App />);
  flush();
  return snapshots;
}

describe('useItemRegistry', () => {
  it('publishes one immutable snapshot for all registrations in a commit', () => {
    const [items, setItems] = createSignal(['a', 'b', 'c']);
    const snapshots = setupRegistry(items);
    const latest = () => snapshots[snapshots.length - 1];

    expect(Array.from(latest().keys())).toEqual(['a', 'b', 'c']);
    expect(latest().get('b')).toBe('value-b');
    expect(snapshots.map((snapshot) => Array.from(snapshot.keys()))).toEqual([[], ['a', 'b', 'c']]);
    const firstFull = latest();

    setItems(['b', 'd']);
    flush();

    expect(Array.from(latest().keys())).toEqual(['b', 'd']);
    expect(latest().get('d')).toBe('value-d');
    // Earlier snapshots are not mutated by later registrations.
    expect(Array.from(firstFull.keys())).toEqual(['a', 'b', 'c']);
  });

  // Solid tracks the keyed items through disposal without a StrictMode effect replay.
  it.todo('publishes every registration under StrictMode double effects');

  it('publishes an empty snapshot once the last item unregisters', () => {
    const [items, setItems] = createSignal(['a', 'b']);
    const snapshots = setupRegistry(items);
    expect(Array.from(snapshots[snapshots.length - 1].keys())).toEqual(['a', 'b']);

    setItems([]);
    flush();

    expect(Array.from(snapshots[snapshots.length - 1].keys())).toEqual([]);
  });
});
