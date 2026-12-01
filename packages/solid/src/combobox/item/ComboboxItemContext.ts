import type { Accessor } from 'solid-js';
import type { RefObject } from '../../solid-utils/refs';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface ComboboxItemContext {
  selected: Accessor<boolean>;
  textRef: RefObject<HTMLElement>;
}

export const ComboboxItemContext = createOptionalContext<ComboboxItemContext>();

export function useComboboxItemContext() {
  const context = useOptionalContext(ComboboxItemContext);
  if (!context) {
    throw new Error(
      'Base UI: ComboboxItemContext is missing. ComboboxItem parts must be placed within <Combobox.Item>.',
    );
  }
  return context;
}
