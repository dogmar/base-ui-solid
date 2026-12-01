import type { MenuRoot } from '../root/MenuRoot';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export interface MenuRadioGroupContext {
  value: any;
  setValue: (newValue: any, eventDetails: MenuRoot.ChangeEventDetails) => void;
  disabled: boolean;
}

export const MenuRadioGroupContext = createOptionalContext<MenuRadioGroupContext>();

export function useMenuRadioGroupContext() {
  const context = useOptionalContext(MenuRadioGroupContext);
  if (context === undefined) {
    throw new Error(
      'Base UI: MenuRadioGroupContext is missing. MenuRadioGroup parts must be placed within <Menu.RadioGroup>.',
    );
  }

  return context;
}
