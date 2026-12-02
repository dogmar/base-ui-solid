import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface FilterDropdownGroupContext {
  registerItem: (id: symbol, retained: boolean) => () => void;
}

export const FilterDropdownGroupContext = createOptionalContext<FilterDropdownGroupContext>();

export function useFilterDropdownGroupContext(): FilterDropdownGroupContext | null {
  return useOptionalContext(FilterDropdownGroupContext) ?? null;
}
