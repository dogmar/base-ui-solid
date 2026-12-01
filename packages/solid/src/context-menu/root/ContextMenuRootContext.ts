import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import type { MenuRoot } from '../../menu/root/MenuRoot';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';
import type { RefObject } from '../../solid-utils/refs';

/**
 * Ported ahead of the full ContextMenu component because the Menu parts read it.
 * Matches `ContextMenuRoot.ChangeEventDetails` in the React tree.
 */
export type ContextMenuRootContextChangeEventDetails =
  BaseUIChangeEventDetails<MenuRoot.ChangeEventReason>;

export interface ContextMenuRootContext {
  anchor: { getBoundingClientRect: () => DOMRect };
  setAnchor: (anchor: ContextMenuRootContext['anchor']) => void;
  backdropRef: RefObject<HTMLDivElement>;
  internalBackdropRef: RefObject<HTMLDivElement>;
  actionsRef: RefObject<{
    setOpen: (nextOpen: boolean, eventDetails: ContextMenuRootContextChangeEventDetails) => void;
  }>;
  positionerRef: RefObject<HTMLElement>;
  allowMouseUpTriggerRef: RefObject<boolean> & { current: boolean };
  initialCursorPointRef: RefObject<{ x: number; y: number }>;
  rootId: string | undefined;
}

export const ContextMenuRootContext = createOptionalContext<ContextMenuRootContext>();

export function useContextMenuRootContext(optional: false): ContextMenuRootContext;
export function useContextMenuRootContext(optional?: true): ContextMenuRootContext | undefined;
export function useContextMenuRootContext(optional = true) {
  const context = useOptionalContext(ContextMenuRootContext);
  if (context === undefined && !optional) {
    throw new Error(
      'Base UI: ContextMenuRootContext is missing. ContextMenu parts must be placed within <ContextMenu.Root>.',
    );
  }
  return context;
}
