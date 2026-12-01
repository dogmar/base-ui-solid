import type { Accessor } from 'solid-js';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface NavigationMenuItemContextValue {
  value: Accessor<any>;
}

export const NavigationMenuItemContext =
  createOptionalContext<NavigationMenuItemContextValue>();

export function useNavigationMenuItemContext() {
  const value = useOptionalContext(NavigationMenuItemContext);
  if (!value) {
    throw new Error(
      'Base UI: NavigationMenuItem parts must be used within a <NavigationMenu.Item>.',
    );
  }
  return value;
}
