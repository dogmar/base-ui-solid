import type { MenuFilterRoot } from '../filter-root/MenuFilterRoot';
import type { MenuFilterSubmenuRoot } from '../filter-submenu-root/MenuFilterSubmenuRoot';
import type { MenuFilterProviderOptions } from './MenuFilterProviderOptions';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

/**
 * What `Menu.FilterProvider` hands to the root directly inside it: the filterable root
 * implementations (the provider is their only importer) and the filter props.
 *
 * Solid port note: `options` reads the provider's props through getters.
 */
export interface MenuFilterProviderContext {
  Root: typeof MenuFilterRoot;
  SubmenuRoot: typeof MenuFilterSubmenuRoot;
  options: MenuFilterProviderOptions;
}

/**
 * Set only directly below a provider. The root that consumes it resets it, so a plain
 * `Menu.SubmenuRoot` inside a filterable menu stays plain.
 */
// Solid port note: a reset provides `null`, since Solid throws on reading an `undefined` value.
export const MenuFilterProviderContext = createOptionalContext<MenuFilterProviderContext | null>();

export function useMenuFilterProviderContext(): MenuFilterProviderContext | undefined {
  return useOptionalContext(MenuFilterProviderContext) ?? undefined;
}
