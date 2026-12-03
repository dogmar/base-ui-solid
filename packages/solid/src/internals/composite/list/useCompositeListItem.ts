import { createEffect, createSignal, onCleanup, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';
import { useCompositeListContext } from './CompositeListContext';
import type { CompositeListContextValue } from './CompositeListContext';
import type { RefObject } from '../../../solid-utils/refs';

export interface UseCompositeListItemParameters<Metadata> {
  /**
   * Whether to guess the initial index from render order, avoiding an index
   * correction after mount for flat lists.
   * @default false
   */
  guess?: boolean | undefined;
  index?: number | undefined;
  label?: string | null | undefined;
  /**
   * Metadata published with the item. Keep object values referentially stable to avoid
   * unnecessarily re-registering the item.
   */
  metadata?: Metadata | undefined;
  /** Keep the ref object stable to avoid unnecessarily re-registering the item. */
  textRef?: RefObject<HTMLElement> | undefined;
  list?: CompositeListContextValue<Metadata> | undefined;
}

interface UseCompositeListItemReturnValue {
  ref: (node: HTMLElement | null) => void;
  index: Accessor<number>;
}

/**
 * Used to register a list item and its index (DOM position) in the `CompositeList`.
 *
 * Solid port notes: `params` fields are read lazily (pass getters for reactive
 * values) and the returned `index` is an accessor.
 */
export function useCompositeListItem<Metadata>(
  params: UseCompositeListItemParameters<Metadata> = {},
): UseCompositeListItemReturnValue {
  const contextList = useCompositeListContext();
  const list = () => params.list ?? contextList;
  const initialIndex = untrack(() =>
    params.index == null && params.guess ? list().guessIndex() : -1,
  );

  const [internalIndex, setInternalIndex] = createSignal(initialIndex, { ownedWrite: true });
  const index: Accessor<number> = () => params.index ?? internalIndex();

  let owner = untrack(list);
  let componentNode: HTMLElement | null = null;

  const makeRegistration = () => ({
    setIndex: setInternalIndex,
    metadata: params.metadata ?? null,
    index: params.index ?? null,
    label: params.label,
    textRef: params.textRef,
  });

  const ref = (node: HTMLElement | null) => {
    if (componentNode) {
      owner.unregister(componentNode, setInternalIndex);
    }

    componentNode = node;

    if (node) {
      owner = untrack(list);
      owner.register(node, untrack(makeRegistration));
    }
  };

  // Registration data is reactive in Solid, so re-register the current node with
  // a fresh snapshot when it changes; the list republishes with the new values.
  createEffect(
    () => ({ list: list(), registration: makeRegistration() }),
    (current) => {
      if (componentNode) {
        if (owner !== current.list) {
          owner.unregister(componentNode, setInternalIndex);
          owner = current.list;
        }
        owner.register(componentNode, current.registration);
      }
    },
    { defer: true },
  );

  void onCleanup(() => {
    if (componentNode) {
      owner.unregister(componentNode, setInternalIndex);
      componentNode = null;
    }
  });

  return { ref, index };
}
