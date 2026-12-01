import { MenuStore } from '../store/MenuStore';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export const MenuSubmenuRootContext = createOptionalContext<MenuSubmenuRootContext>();

export interface MenuSubmenuRootContext {
  parentMenu: MenuStore<unknown>;
}

export function useMenuSubmenuRootContext(): MenuSubmenuRootContext | undefined {
  return useOptionalContext(MenuSubmenuRootContext);
}
