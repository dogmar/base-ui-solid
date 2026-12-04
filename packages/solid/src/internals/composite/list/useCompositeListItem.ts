import { createEffect, createSignal, onCleanup, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';
import { useCompositeListContext } from './CompositeListContext';
import {
  setCompositeListItemAttachment,
  useCompositeListItemAttached,
} from './CompositeListItemAttachedContext';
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
 * values) and the returned `index` is an accessor. An item below a detached
 * `CompositeListItemAttachedContext` stays unregistered and its index reads -1.
 */
export function useCompositeListItem<Metadata>(
  params: UseCompositeListItemParameters<Metadata> = {},
): UseCompositeListItemReturnValue {
  const contextList = useCompositeListContext();
  const list = () => params.list ?? contextList;
  const initialIndex = untrack(() =>
    params.index == null && params.guess ? list().guessIndex() : -1,
  );

  const attachment = useCompositeListItemAttached();
  const attached = attachment.attached;

  const [internalIndex, setInternalIndex] = createSignal(initialIndex, { ownedWrite: true });
  // A detached item reads -1 once the effect below unregisters it. Every per-item selector that
  // takes the index re-reads it on each store write, so the common path reads one signal: also
  // reading `attached` made opening and closing a 2,000-item filterable Select 10–15% slower.
  // An explicit index never goes through the effect, so it checks `attached` itself.
  const index: Accessor<number> = () => {
    const explicitIndex = params.index;
    if (explicitIndex == null) {
      return internalIndex();
    }
    return attached() ? explicitIndex : -1;
  };

  let owner = untrack(list);
  let componentNode: HTMLElement | null = null;

  const makeRegistration = () => ({
    setIndex: setInternalIndex,
    metadata: params.metadata ?? null,
    index: params.index ?? null,
    label: params.label,
    textRef: params.textRef,
  });

  // Whether `componentNode` is registered with `owner`.
  let registered = false;

  function unregister() {
    if (registered && componentNode) {
      owner.unregister(componentNode, setInternalIndex);
    }
    registered = false;
  }

  const ref = (node: HTMLElement | null) => {
    unregister();

    componentNode = node;

    if (node) {
      setCompositeListItemAttachment(node, attachment);
    }

    // A ref runs during setup, so it reads the attachment synchronously (PORTING.md rule 52).
    if (node && attachment.isAttached()) {
      owner = untrack(list);
      owner.register(node, untrack(makeRegistration));
      registered = true;
    }
  };

  // Registration data is reactive in Solid, so re-register the current node with
  // a fresh snapshot when it changes; the list republishes with the new values.
  // Detaching unregisters the node and attaching registers it again.
  createEffect(
    () => ({ list: list(), registration: makeRegistration(), attached: attached() }),
    (current) => {
      if (!componentNode) {
        return;
      }
      if (!current.attached) {
        if (registered) {
          unregister();
          setInternalIndex(-1);
        }
        return;
      }
      if (registered && owner !== current.list) {
        unregister();
      }
      owner = current.list;
      owner.register(componentNode, current.registration);
      registered = true;
    },
    { defer: true },
  );

  void onCleanup(() => {
    unregister();
    componentNode = null;
  });

  return { ref, index };
}
