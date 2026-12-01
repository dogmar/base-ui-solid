import type { Accessor } from 'solid-js';
import { useComboboxDerivedItemsContext } from '../ComboboxRootContext';

/**
 * Returns the internally filtered items.
 *
 * Solid port note: returns an accessor.
 */
export function useFilteredItems<T>(): Accessor<T[]> {
  const items = useComboboxDerivedItemsContext();
  return items.filteredItems as Accessor<T[]>;
}
