import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface MenuCheckboxItemContext {
  checked: boolean;
  highlighted: boolean;
  disabled: boolean;
}

export const MenuCheckboxItemContext = createOptionalContext<MenuCheckboxItemContext>();

export function useMenuCheckboxItemContext() {
  const context = useOptionalContext(MenuCheckboxItemContext);
  if (context === undefined) {
    throw new Error(
      'Base UI: MenuCheckboxItemContext is missing. MenuCheckboxItem parts must be placed within <Menu.CheckboxItem>.',
    );
  }

  return context;
}
