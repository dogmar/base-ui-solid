import { Store } from '../solid-utils/store';
import { EMPTY_OBJECT, NOOP } from '../base-utils/empty';

export type State = {
  visibleItemIds: ReadonlySet<symbol> | null;
  registeredItemCount: number;
};

export const selectors = {
  // A null `visibleItemIds` means no query, so fall back to whether anything registered.
  isEmpty: (state: State) =>
    state.visibleItemIds === null
      ? state.registeredItemCount === 0
      : state.visibleItemIds.size === 0,
  isItemVisible: (state: State, id: symbol) =>
    state.visibleItemIds === null || state.visibleItemIds.has(id),
};

export class FilterDropdownStore extends Store<Readonly<State>, object, typeof selectors> {
  constructor() {
    super({ visibleItemIds: null, registeredItemCount: 0 }, EMPTY_OBJECT, selectors);
  }
}

let detachedOwner: { registerItem: () => () => void; store: FilterDropdownStore } | undefined;

/**
 * Stand-in for an item whose owning dropdown is absent, such as a filterable submenu's trigger
 * inside a plain parent menu. Nothing registers and every item stays visible.
 *
 * Solid port note: created lazily so the store's signal isn't allocated at module evaluation.
 */
export function getDetachedOwner() {
  if (detachedOwner === undefined) {
    detachedOwner = { registerItem: () => NOOP, store: new FilterDropdownStore() };
  }
  return detachedOwner;
}
