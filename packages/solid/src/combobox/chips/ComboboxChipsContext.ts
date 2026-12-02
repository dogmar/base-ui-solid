import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface ComboboxChipsContext {
  chipsRef: { current: Array<HTMLButtonElement | null> };
}

export const ComboboxChipsContext = createOptionalContext<ComboboxChipsContext>();

export function useComboboxChipsContext() {
  return useOptionalContext(ComboboxChipsContext);
}
