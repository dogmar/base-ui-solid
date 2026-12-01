import type { Accessor } from 'solid-js';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface ComboboxChipsContext {
  highlightedChipIndex: Accessor<number | undefined>;
  setHighlightedChipIndex: (value: number | undefined) => void;
  chipsRef: { current: Array<HTMLButtonElement | null> };
}

export const ComboboxChipsContext = createOptionalContext<ComboboxChipsContext>();

export function useComboboxChipsContext() {
  return useOptionalContext(ComboboxChipsContext);
}
