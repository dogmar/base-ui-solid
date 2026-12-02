import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';
import type { UseAnchorPositioningReturnValue } from '../../internals/legacyUseAnchorPositioning';

export type NavigationMenuPositionerContext = UseAnchorPositioningReturnValue;

export const NavigationMenuPositionerContext =
  createOptionalContext<NavigationMenuPositionerContext>();

export function useNavigationMenuPositionerContext(
  optional: true,
): NavigationMenuPositionerContext | undefined;
export function useNavigationMenuPositionerContext(
  optional?: false,
): NavigationMenuPositionerContext;
export function useNavigationMenuPositionerContext(optional = false) {
  const context = useOptionalContext(NavigationMenuPositionerContext);
  if (!context && !optional) {
    throw new Error(
      'Base UI: NavigationMenuPositionerContext is missing. NavigationMenuPositioner parts must be placed within <NavigationMenu.Positioner>.',
    );
  }
  return context;
}
