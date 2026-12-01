import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export const MenuPortalContext = createOptionalContext<() => boolean>();

export function useMenuPortalContext() {
  const value = useOptionalContext(MenuPortalContext);
  if (value === undefined) {
    throw new Error('Base UI: <Menu.Portal> is missing.');
  }
  return value;
}
