import type { MenuRoot } from '../menu/root/MenuRoot';
import { createOptionalContext, useOptionalContext } from '../solid-utils/optionalContext';
import type { RefObject } from '../solid-utils/refs';

/**
 * Ported ahead of the full Menubar component because the Menu parts read it.
 * A future Menubar port should provide the reactive fields as getters on the
 * context object so property reads stay reactive.
 */
export interface MenubarContext {
  modal: boolean;
  disabled: boolean;
  contentElement: HTMLElement | null;
  setContentElement: (element: HTMLElement | null) => void;
  hasSubmenuOpen: boolean;
  setHasSubmenuOpen: (open: boolean) => void;
  orientation: MenuRoot.Orientation;
  allowMouseUpTriggerRef: RefObject<boolean> & { current: boolean };
  rootId: string | undefined;
}

export const MenubarContext = createOptionalContext<MenubarContext | null>();

export function useMenubarContext(optional?: false): MenubarContext;
export function useMenubarContext(optional: true): MenubarContext | null;
export function useMenubarContext(optional?: boolean) {
  const context = useOptionalContext(MenubarContext) ?? null;
  if (context === null && !optional) {
    throw new Error(
      'Base UI: MenubarContext is missing. Menubar parts must be placed within <Menubar>.',
    );
  }

  return context;
}
