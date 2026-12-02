import { createEffect, createRenderEffect, createSignal, onCleanup, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';
import { useFilterDropdownItemContext } from '../root/FilterDropdownRootContext';
import type { FilterDropdownItemContext } from '../root/FilterDropdownRootContext';
import { useFilterDropdownGroupContext } from '../group/FilterDropdownGroupContext';
import { getDetachedOwner } from '../store';
import type { RefCallback } from '../../solid-utils/refs';

export interface UseFilterDropdownItemParameters {
  /**
   * A text representation of the item used for filtering. Falls back to the rendered text.
   */
  label?: string | undefined;
  /**
   * Keeps the nearest group visible while this filtered-out item must remain mounted.
   */
  retainGroup?: boolean | undefined;
  /**
   * The dropdown that owns this item, when it isn't the nearest one. A filterable submenu's
   * trigger sits inside its own submenu's root but belongs to the enclosing list.
   * Read once.
   */
  context?: FilterDropdownItemContext | null | undefined;
}

export interface UseFilterDropdownItemReturnValue {
  /**
   * Whether the item matches the current query and should render.
   */
  visible: Accessor<boolean>;
  /**
   * Ref for the rendered element, used to read its text when no `label` is given.
   */
  ref: RefCallback<HTMLElement>;
}

/**
 * Registers an item with the enclosing filter root and reports whether the query keeps it.
 *
 * The item renders once before it is registered so its rendered text can be read and cached: a
 * popup can open with a query that already excludes the item, and a hidden item has no text left
 * to match against.
 *
 * Solid port note: `params` should be a reactive object (getters for `label` and `retainGroup`);
 * `visible` is an accessor and `ref` a callback. The React version also derives a filtered-out
 * item's text from its React `children`; Solid children are rendered nodes that can't be read
 * without instantiating them, so a filtered-out item matches against the text it last rendered
 * (or its `label`). A text change of a rendered item is picked up with a `MutationObserver`,
 * where React re-registers on re-render.
 *
 * @internal
 */
export function useFilterDropdownItem(
  params: UseFilterDropdownItemParameters,
): UseFilterDropdownItemReturnValue {
  const contextParam = untrack(() => params.context);
  const nearestContext = useFilterDropdownItemContext(contextParam !== undefined);
  const groupContext = useFilterDropdownGroupContext();
  const owner = contextParam === undefined ? nearestContext : contextParam;
  const { registerItem, store } = owner ?? getDetachedOwner();
  const registerGroupItem = groupContext?.registerItem;

  const itemId = Symbol('filter-dropdown-item');
  let element: HTMLElement | null = null;
  let registeredText: string | undefined;
  let unregister: (() => void) | undefined;
  let observer: MutationObserver | undefined;

  const matched = store.useState('isItemVisible', itemId);
  // An initial item is visible before registration (`visibleItemIds` is null), so start
  // registered. A late item under an active filter starts unregistered and renders once so its
  // DOM text can be captured.
  const [registered, setRegistered] = createSignal(untrack(matched), { ownedWrite: true });

  const label = () => params.label;

  function resolveText() {
    const currentLabel = untrack(label);
    if (currentLabel != null) {
      return currentLabel;
    }
    if (element !== null) {
      return element.textContent ?? '';
    }
    return registeredText ?? '';
  }

  function register(resolvedText?: string) {
    const text = resolvedText ?? resolveText();
    if (text) {
      registeredText = text;
    }
    return registerItem(itemId, {
      getText() {
        // A mounted item reports what it renders now, even nothing, since a descendant can change
        // its text without the item re-rendering. A filtered-out item falls back to the cached
        // text.
        if (untrack(label) == null && element) {
          registeredText = element.textContent ?? '';
        }
        return registeredText;
      },
    });
  }

  function reregister(text?: string) {
    unregister?.();
    unregister = register(text);
  }

  createEffect(label, () => {
    reregister();
    setRegistered(true);
  });

  void onCleanup(() => {
    observer?.disconnect();
    unregister?.();
    unregister = undefined;
  });

  if (registerGroupItem) {
    createRenderEffect(
      () => params.retainGroup ?? false,
      (retainGroup) => registerGroupItem(itemId, retainGroup),
    );
  }

  // Re-register when the rendered text changes, so the active query runs again.
  function handleMutation() {
    if (element === null || untrack(label) != null) {
      return;
    }
    const text = element.textContent ?? '';
    if (text !== registeredText) {
      registeredText = text;
      reregister(text);
    }
  }

  const ref: RefCallback<HTMLElement> = (node) => {
    if (node === element) {
      return;
    }
    observer?.disconnect();
    element = node;
    if (node === null) {
      return;
    }
    if (untrack(label) == null && typeof MutationObserver !== 'undefined') {
      observer ??= new MutationObserver(handleMutation);
      observer.observe(node, { characterData: true, childList: true, subtree: true });
    }
  };

  return { visible: () => !registered() || matched(), ref };
}
