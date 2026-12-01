import { platform } from '../../base-utils/platform';
import { untrack } from 'solid-js';
import type { HTMLProps } from '../../internals/types';
import type { MenuHandleStore } from '../store/MenuStore';
import { REASONS } from '../../internals/reasons';
import { useContextMenuRootContext } from '../../context-menu/root/ContextMenuRootContext';
import { dispatchClickWithModifiers } from '../../utils/dispatchClickWithModifiers';
import type { UseMenuItemMetadata } from './useMenuItem';
import type { RefObject } from '../../solid-utils/refs';

export interface UseMenuItemCommonPropsParameters {
  /**
   * Whether to close the menu when the item is clicked.
   */
  closeOnClick: boolean;
  /**
   * Determines if the menu item is highlighted.
   */
  highlighted: boolean;
  /**
   * The id of the menu item.
   */
  id: string | undefined;
  /**
   * The node id of the menu positioner.
   */
  nodeId: string | undefined;
  /**
   * The menu store.
   */
  store: MenuHandleStore<any>;
  /**
   * Whether a typeahead session is in progress.
   */
  typingRef?: { current: boolean } | RefObject<boolean> | undefined;
  /**
   * Ref to the item element.
   */
  itemRef: RefObject<HTMLElement>;
  /**
   * Metadata for checking item type before triggering click.
   */
  itemMetadata: UseMenuItemMetadata;
}

/**
 * Returns common props shared by all menu item types.
 * This hook extracts the shared logic for id, role, tabIndex, onKeyDown,
 * onMouseMove, onClick, and onMouseUp handlers.
 *
 * Solid port note: `params` should be a reactive object (use getters for reactive values).
 * The returned props object is identity-stable with reactive getters.
 */
export function useMenuItemCommonProps(params: UseMenuItemCommonPropsParameters): HTMLProps {
  const store = untrack(() => params.store);
  const itemRef = untrack(() => params.itemRef);
  const itemMetadata = untrack(() => params.itemMetadata);

  const open = store.useState('open');
  const contextMenuContext = useContextMenuRootContext(true);
  const isContextMenu = contextMenuContext !== undefined;

  const menuEvents = () => store.select('floatingTreeRoot').events;

  return {
    get id() {
      return params.id;
    },
    role: 'menuitem' as const,
    get tabindex() {
      return open() && params.highlighted ? 0 : -1;
    },
    onKeyDown(event: KeyboardEvent) {
      if (event.key === ' ' && untrack(() => params.typingRef)?.current) {
        event.preventDefault();
      }
    },
    onMouseMove(event: MouseEvent) {
      const nodeId = untrack(() => params.nodeId);
      if (!nodeId) {
        return;
      }

      // Inform the floating tree that a menu item within this menu was hovered/moved over
      // so unrelated descendant submenus can be closed.
      menuEvents().emit('itemhover', {
        nodeId,
        target: event.currentTarget,
      });
    },
    onClick(event: MouseEvent) {
      if (untrack(() => params.closeOnClick)) {
        menuEvents().emit('close', { domEvent: event, reason: REASONS.itemPress });
      }
    },
    onMouseUp(event: MouseEvent) {
      if (contextMenuContext) {
        const initialCursorPoint = contextMenuContext.initialCursorPointRef.current;
        contextMenuContext.initialCursorPointRef.current = null;
        if (
          isContextMenu &&
          initialCursorPoint &&
          Math.abs(event.clientX - initialCursorPoint.x) <= 1 &&
          Math.abs(event.clientY - initialCursorPoint.y) <= 1
        ) {
          return;
        }

        // On non-macOS platforms, this mouseup belongs to the right-click gesture
        // that opened the context menu, so it must not activate an item.
        if (isContextMenu && !platform.os.mac && event.button === 2) {
          return;
        }
      }

      if (
        itemRef.current &&
        store.context.allowMouseUpTriggerRef.current &&
        (!isContextMenu || event.button === 2)
      ) {
        // This fires whenever the user clicks on the trigger, moves the cursor, and releases it
        // over the item. We trigger the click and override the `closeOnClick` preference to
        // always close the menu.
        if (itemMetadata.type === 'regular-item') {
          // `detail: 1` marks this as a mouse-gesture click so MenuRoot doesn't
          // treat it as a keyboard activation (`detail === 0` → `data-instant`).
          dispatchClickWithModifiers(itemRef.current, event, { detail: 1 });
        }
      }
    },
  };
}

export interface UseMenuItemCommonPropsState {}
