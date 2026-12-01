import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export type MenuGroupContext = (
  updater: string | undefined | ((currentId: string | undefined) => string | undefined),
) => void;

export const MenuGroupContext = createOptionalContext<MenuGroupContext>();

export function useMenuGroupRootContext() {
  const context = useOptionalContext(MenuGroupContext);
  if (context === undefined) {
    throw new Error(
      'Base UI: MenuGroupContext is missing. Menu group parts must be used within <Menu.Group> or <Menu.RadioGroup>.',
    );
  }

  return context;
}
