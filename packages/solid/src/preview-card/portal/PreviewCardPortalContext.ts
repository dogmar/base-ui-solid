import type { Accessor } from 'solid-js';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

/**
 * Holds the portal's `keepMounted` value.
 * Solid port note: the context carries an accessor for the reactive value.
 */
export const PreviewCardPortalContext = createOptionalContext<Accessor<boolean>>();

export function usePreviewCardPortalContext() {
  const value = useOptionalContext(PreviewCardPortalContext);
  if (value === undefined) {
    throw new Error('Base UI: <PreviewCard.Portal> is missing.');
  }
  return value;
}
