import type { Accessor } from 'solid-js';
import type { ElementProps } from '../../utils/popups/types';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

/**
 * Solid port note: the dismiss props belong to the active trigger's root
 * store, which changes identity over time, so the context carries an accessor.
 */
export const NavigationMenuDismissContext =
  createOptionalContext<Accessor<ElementProps | undefined>>();

export function useNavigationMenuDismissContext() {
  return useOptionalContext(NavigationMenuDismissContext);
}
