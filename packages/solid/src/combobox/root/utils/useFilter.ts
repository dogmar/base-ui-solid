import { createCollatorItemFilter, createSingleSelectionCollatorFilter } from './index';
import { getFilter } from '../../../internals/filter';
import type { Filter, GetFilterParameters as UseFilterOptions } from '../../../internals/filter';

export type { Filter, UseFilterOptions };

/**
 * Matches items against a query using `Intl.Collator` for robust string matching.
 */
export const useCoreFilter = getFilter;

export interface UseComboboxFilterOptions extends UseFilterOptions {
  /**
   * Whether the combobox is in multiple selection mode.
   * @default false
   */
  multiple?: boolean | undefined;
  /**
   * The current value of the combobox, used to keep every item visible while the query still
   * matches the selection.
   */
  value?: any;
}

function collatorOptionsOf(options: UseComboboxFilterOptions): UseFilterOptions {
  const collatorOptions: Record<string, any> = {};
  for (const key of Object.keys(options)) {
    if (key !== 'multiple' && key !== 'value') {
      collatorOptions[key] = (options as Record<string, any>)[key];
    }
  }
  return collatorOptions;
}

/**
 * Matches items against a query using `Intl.Collator` for robust string matching.
 *
 * Solid port note: `options` fields are read lazily (pass getters for reactive values).
 */
export function useComboboxFilter(options: UseComboboxFilterOptions = {}): Filter {
  const coreFilter = () => getFilter(collatorOptionsOf(options));

  const contains: Filter['contains'] = (
    item: any,
    query: string,
    itemToString?: (item: any) => string,
  ) => {
    if (options.multiple ?? false) {
      return createCollatorItemFilter(coreFilter(), itemToString)(item, query);
    }
    return createSingleSelectionCollatorFilter(
      coreFilter(),
      itemToString,
      options.value,
    )(item, query);
  };

  return {
    contains,
    startsWith: (item, query, itemToString) => coreFilter().startsWith(item, query, itemToString),
    endsWith: (item, query, itemToString) => coreFilter().endsWith(item, query, itemToString),
  };
}
