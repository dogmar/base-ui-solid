import type { Accessor } from 'solid-js';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export const ComboboxPortalContext = createOptionalContext<Accessor<boolean>>();

export function useComboboxPortalContext() {
  const context = useOptionalContext(ComboboxPortalContext);
  if (context === undefined) {
    throw new Error('Base UI: <Combobox.Portal> is missing.');
  }
  return context;
}
