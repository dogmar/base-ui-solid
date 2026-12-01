import type { Accessor } from 'solid-js';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

/**
 * Holds the portal's `keepMounted` value.
 * Solid port note: the context carries an accessor for the reactive value.
 */
export const PopoverPortalContext = createOptionalContext<Accessor<boolean>>();

export function usePopoverPortalContext() {
  const value = useOptionalContext(PopoverPortalContext);
  if (value === undefined) {
    throw new Error('Base UI: <Popover.Portal> is missing.');
  }
  return value;
}
