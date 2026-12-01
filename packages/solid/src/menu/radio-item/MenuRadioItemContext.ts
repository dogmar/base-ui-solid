import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface MenuRadioItemContext {
  checked: boolean;
  highlighted: boolean;
  disabled: boolean;
}

export const MenuRadioItemContext = createOptionalContext<MenuRadioItemContext>();

export function useMenuRadioItemContext() {
  const context = useOptionalContext(MenuRadioItemContext);
  if (context === undefined) {
    throw new Error(
      'Base UI: MenuRadioItemContext is missing. MenuRadioItem parts must be placed within <Menu.RadioItem>.',
    );
  }

  return context;
}
