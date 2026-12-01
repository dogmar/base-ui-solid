import type { Accessor } from 'solid-js';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export const NavigationMenuPortalContext = createOptionalContext<Accessor<boolean>>();

export function useNavigationMenuPortalContext() {
  const value = useOptionalContext(NavigationMenuPortalContext);
  if (value === undefined) {
    throw new Error('Base UI: <NavigationMenu.Portal> is missing.');
  }
  return value;
}
