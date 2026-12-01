import type { Accessor } from 'solid-js';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface ComboboxChipContext {
  index: Accessor<number>;
}

export const ComboboxChipContext = createOptionalContext<ComboboxChipContext>();

export function useComboboxChipContext() {
  const context = useOptionalContext(ComboboxChipContext);
  if (!context) {
    throw new Error(
      'Base UI: ComboboxChipContext is missing. ComboboxChip parts must be placed within <Combobox.Chip>.',
    );
  }
  return context;
}
