import { createMemo, createSignal } from 'solid-js';
import type { Accessor } from 'solid-js';

type RegisterItem<Key, Item> = (key: Key, item: Item) => () => void;

/**
 * Collects item registrations into one immutable snapshot per update.
 * Also returns the live registry for reads that must include the registrations of the current
 * update before its snapshot is published.
 *
 * Solid port note: `items` is an accessor. Signal writes are batched until the next flush, so
 * every registration made in one pass lands in a single snapshot without the React version's
 * explicit scheduling.
 */
export function useItemRegistry<Key, Item>(): ItemRegistry<Key, Item> {
  const itemRegistry = new Map<Key, Item>();

  const [registryVersion, setRegistryVersion] = createSignal(0, { ownedWrite: true });

  const registerItem = (key: Key, item: Item) => {
    itemRegistry.set(key, item);
    setRegistryVersion((version) => version + 1);

    return () => {
      itemRegistry.delete(key);
      setRegistryVersion((version) => version + 1);
    };
  };

  const registeredItems = createMemo(() => {
    registryVersion();
    return new Map(itemRegistry) as ReadonlyMap<Key, Item>;
  });

  return { items: registeredItems, registerItem, liveItems: itemRegistry };
}

export interface ItemRegistry<Key, Item> {
  /** The snapshot published after the latest update's registrations. */
  items: Accessor<ReadonlyMap<Key, Item>>;
  registerItem: RegisterItem<Key, Item>;
  /** The registry itself, including registrations whose snapshot hasn't been published yet. */
  liveItems: ReadonlyMap<Key, Item>;
}
