import type { Accessor } from 'solid-js';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface ComboboxGroupContext {
  labelId: Accessor<string | undefined>;
  setLabelId: (
    value: string | undefined | ((prev: string | undefined) => string | undefined),
  ) => void;
  /**
   * Optional list of items that belong to this group. Used by nested
   * collections to render group-specific items.
   */
  items?: Accessor<readonly any[] | undefined> | undefined;
}

export const ComboboxGroupContext = createOptionalContext<ComboboxGroupContext>();

export function useComboboxGroupContext() {
  const context = useOptionalContext(ComboboxGroupContext);
  if (context === undefined) {
    throw new Error(
      'Base UI: ComboboxGroupContext is missing. ComboboxGroup parts must be placed within <Combobox.Group>.',
    );
  }
  return context;
}
