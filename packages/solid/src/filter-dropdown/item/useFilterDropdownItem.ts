import { createEffect, createRenderEffect, onCleanup, untrack } from 'solid-js';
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
   * Keeps the nearest group visible while this filtered-out item must stay in the list.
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
   * The same, read synchronously from the store, for setup and refs (PORTING.md rule 52).
   */
  isVisible: () => boolean;
  /**
   * Ref for the item's element, used to read its text when no `label` is given. Render the item
   * with `renderFilterDropdownItem` so the element outlives the query.
   */
  ref: RefCallback<HTMLElement>;
}

/**
 * Registers an item with the enclosing filter root and reports whether the query keeps it.
 *
 * Solid port note: `params` should be a reactive object (getters for `label` and `retainGroup`);
 * `visible` is an accessor and `ref` a callback. React derives a filtered-out item's text from its
 * React `children`. Solid children are rendered nodes, so the item is rendered with
 * `renderFilterDropdownItem`, which keeps a filtered-out item's element alive outside the document.
 * The query then matches the element's current text whether or not it is in the list. A text
 * change is picked up with a `MutationObserver`, where React re-registers on re-render.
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
  let renderedText: string | undefined;
  let unregister: (() => void) | undefined;
  let observer: MutationObserver | undefined;

  const visible = store.useState('isItemVisible', itemId);
  const label = () => params.label;

  function getText() {
    const currentLabel = untrack(label);
    if (currentLabel != null) {
      return currentLabel;
    }
    renderedText = element?.textContent ?? '';
    return renderedText;
  }

  function reregister() {
    unregister?.();
    unregister = registerItem(itemId, { getText });
  }

  // Registers after the item's element exists, so its text can be read. A late item under an
  // active filter stays out of the list until the query matches it.
  createEffect(label, reregister);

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

  // Re-register when the text changes, in or out of the list, so the active query runs again.
  function handleMutation() {
    if (element === null || untrack(label) != null) {
      return;
    }
    if ((element.textContent ?? '') !== renderedText) {
      reregister();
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

  const isVisible = () => store.select('isItemVisible', itemId) as boolean;

  return { visible, isVisible, ref };
}
