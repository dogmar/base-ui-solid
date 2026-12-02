import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface FilterDropdownGroupContext {
  registerItem: (id: symbol, retained: boolean) => () => void;
}

// Solid port note: a reset provides `null`, since Solid throws on reading an `undefined` value.
export const FilterDropdownGroupContext =
  createOptionalContext<FilterDropdownGroupContext | null>();

export function useFilterDropdownGroupContext(): FilterDropdownGroupContext | null {
  return useOptionalContext(FilterDropdownGroupContext) ?? null;
}
