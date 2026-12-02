import { createEffect, createMemo, createRenderEffect, untrack, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { PopupTreeNode } from '../../utils/popups/tree/PopupTree';
import { MenuPositionerContext } from './MenuPositionerContext';
import { useMenuRootContext } from '../root/MenuRootContext';
import type { MenuRoot } from '../root/MenuRoot';
import type {
  Align,
  Side,
  UseAnchorPositioningSharedParameters,
} from '../../internals/useAnchorPositioning';
import type { BaseUIComponentProps } from '../../internals/types';
import { CompositeList } from '../../internals/composite/list/CompositeList';
import { InternalBackdrop } from '../../utils/popups/InternalBackdrop';
import { useMenuPortalContext } from '../portal/MenuPortalContext';
import { DROPDOWN_COLLISION_AVOIDANCE, POPUP_COLLISION_AVOIDANCE } from '../../internals/constants';
import { useContextMenuRootContext } from '../../context-menu/root/ContextMenuRootContext';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { getMenuTreeEvents } from '../utils/menuTreeEvents';
import type { MenuNodeOpenChangeDetails } from '../utils/menuTreeEvents';
import { useTriggerSwitchTransition } from '../../internals/useTriggerSwitchTransition';
import { usePopupPositioner } from '../../utils/popups/popupPositioner';
import { useAnchoredPopupScrollLock } from '../../utils/popups/useAnchoredPopupScrollLock';
import { useTimeout } from '../../solid-utils/timers';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

/**
 * Positions the menu popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuPositioner(componentProps: MenuPositioner.Props): JSX.Element {
  const { store, virtualFocus, syncHighlightedItem } = useMenuRootContext();
  const keepMounted = useMenuPortalContext();
  const contextMenuContext = useContextMenuRootContext(true);

  const parent = store.useState('parent');
  const floatingTreeRoot = store.useState('popupTree');
  const modal = store.useState('modal');
  const openMethod = store.useState('openMethod');
  const triggerElement = store.useState('activeTriggerElement');
  const positionerElement = store.useState('positionerElement');
  const lastOpenChangeReason = store.useState('lastOpenChangeReason');
  const floatingNodeId = store.useState('popupNodeId');
  const floatingParentNodeId = store.useState('popupParentNodeId');
  const domReference = store.useState('anchorElement');

  const isContextMenuParent = () => parent().type === 'context-menu';

  const anchor = () => {
    const currentParent = parent();
    if (currentParent.type === 'context-menu') {
      return componentProps.anchor ?? currentParent.context?.anchor;
    }
    return componentProps.anchor;
  };

  const align = () => {
    let value = componentProps.align;
    if (isContextMenuParent()) {
      value = value ?? 'start';
    }
    return value;
  };

  const usesContextMenuOffsets = () =>
    isContextMenuParent() && !componentProps.side && align() !== 'center';

  const sideOffset = () => {
    if (usesContextMenuOffsets()) {
      return componentProps.sideOffset ?? -5;
    }
    return componentProps.sideOffset;
  };

  const alignOffset = () => {
    if (usesContextMenuOffsets()) {
      return componentProps.alignOffset ?? 2;
    }
    return componentProps.alignOffset;
  };

  const computedSide = () => {
    let value = componentProps.side;
    const currentParent = parent();
    if (currentParent.type === 'menu') {
      value = value ?? 'inline-end';
    } else if (currentParent.type === 'menubar') {
      value = value ?? (currentParent.context.orientation === 'vertical' ? 'inline-end' : 'bottom');
    }
    return value;
  };

  const computedAlign = () => {
    const currentParent = parent();
    if (currentParent.type === 'menu' || currentParent.type === 'menubar') {
      return align() ?? 'start';
    }
    return align();
  };

  const collisionAvoidance = () => {
    const defaultCollisionAvoidance =
      parent().type === 'menu' ? POPUP_COLLISION_AVOIDANCE : DROPDOWN_COLLISION_AVOIDANCE;
    return componentProps.collisionAvoidance ?? defaultCollisionAvoidance;
  };

  const {
    renderElement,
    positioning: positioner,
    open,
    mounted,
  } = usePopupPositioner(store, componentProps, {
    get keepMounted() {
      return keepMounted();
    },
    positioning: {
      get anchor() {
        return anchor();
      },
      get collisionAvoidance() {
        return collisionAvoidance();
      },
      get positionMethod() {
        return contextMenuContext ? ('fixed' as const) : componentProps.positionMethod;
      },
      get side() {
        return computedSide();
      },
      get sideOffset() {
        return sideOffset();
      },
      get align() {
        return computedAlign();
      },
      get alignOffset() {
        return alignOffset();
      },
      get arrowPadding() {
        return isContextMenuParent() ? 0 : componentProps.arrowPadding;
      },
      get shift() {
        const avoidance = collisionAvoidance();
        return isContextMenuParent()
          ? {
              crossAxis: !('side' in avoidance && avoidance.side === 'flip'),
              rootBoundary: 'layoutViewport' as const,
            }
          : undefined;
      },
      get lazyFlip() {
        return virtualFocus ? ('placement' as const) : false;
      },
    },
    state: {
      get nested() {
        return parent().type === 'menu';
      },
    },
  });

  // Listeners are registered keyed on the tree with live store reads: in React the listener
  // closures are re-created in effect order before the emit effect re-runs, but Solid gives no
  // such ordering guarantee between sibling effects, so a captured `floatingNodeId` could be stale
  // when the same flush both updates it and emits `nodeOpenChange` (a spurious self-close).
  createRenderEffect(
    () => floatingTreeRoot(),
    (tree) => {
      const menuEvents = getMenuTreeEvents(tree);

      function onMenuOpenChange(details: MenuNodeOpenChangeDetails) {
        const nodeId = store.select('popupNodeId');
        if (details.open) {
          if (details.parentNodeId === nodeId) {
            store.set('hoverEnabled', false);
          }
          // A submenu that is already closed has nothing to close, and a dropped close would
          // cancel a hover open it has pending. This mirrors the drop rule in `setOpen`.
          if (
            details.nodeId !== nodeId &&
            details.parentNodeId === store.select('popupParentNodeId') &&
            (store.state.open || store.state.openProp)
          ) {
            store.setOpen(false, createChangeEventDetails(REASONS.siblingOpen));
          }
        }
      }

      function onParentClose(details: MenuNodeOpenChangeDetails) {
        const parentNodeId = store.select('popupParentNodeId');
        if (parentNodeId == null) {
          return;
        }

        if (details.open || details.nodeId !== parentNodeId) {
          return;
        }

        const reason: MenuRoot.ChangeEventReason = details.reason ?? REASONS.siblingOpen;
        store.setOpen(false, createChangeEventDetails(reason));
      }

      menuEvents.on('nodeOpenChange', onMenuOpenChange);
      menuEvents.on('nodeOpenChange', onParentClose);

      return () => {
        menuEvents.off('nodeOpenChange', onMenuOpenChange);
        menuEvents.off('nodeOpenChange', onParentClose);
      };
    },
  );

  const closeTimeout = useTimeout();

  // Clear pending close timeout when the menu closes.
  createEffect(
    () => open(),
    (currentOpen) => {
      if (!currentOpen) {
        closeTimeout.clear();
      }
    },
  );

  // Close unrelated child submenus when hovering a different item in the parent menu.
  createRenderEffect(
    () => floatingTreeRoot(),
    (tree) => {
      const menuEvents = getMenuTreeEvents(tree);

      function onItemHover(event: { nodeId: string | undefined; target: Element | null }) {
        // If an item within our parent menu is hovered, and this menu's trigger is not that item,
        // close this submenu. This ensures hovering a different item in the parent closes other
        // branches.
        if (!store.select('open') || event.nodeId !== store.select('popupParentNodeId')) {
          return;
        }

        const currentTriggerElement = store.select('activeTriggerElement');

        if (event.target && currentTriggerElement && currentTriggerElement !== event.target) {
          const delay = store.select('closeDelay');
          if (delay > 0) {
            if (!closeTimeout.isStarted()) {
              closeTimeout.start(delay, () => {
                store.setOpen(false, createChangeEventDetails(REASONS.siblingOpen));
              });
            }
          } else {
            store.setOpen(false, createChangeEventDetails(REASONS.siblingOpen));
          }
        } else {
          // User re-hovered the submenu trigger, cancel pending close.
          closeTimeout.clear();
        }
      }

      menuEvents.on('nodeItemHover', onItemHover);
      return () => {
        menuEvents.off('nodeItemHover', onItemHover);
      };
    },
  );

  // The parent node id a close reports is the one the open session had: the selector resolves the
  // trigger-provided parent only while the popup is mounted, and in the Solid port a close and its
  // unmount can land in the same flush, so a live read at emit time would report `null` for a
  // detached-trigger menu and its ancestors would never hear about the close.
  let openSessionParentNodeId: string | null = null;
  createEffect(
    () => ({
      tree: floatingTreeRoot(),
      open: open(),
      floatingNodeId: floatingNodeId(),
      floatingParentNodeId: floatingParentNodeId(),
    }),
    (current) => {
      // Live reads otherwise, so the emitted ids can never disagree with the store state that the
      // `nodeOpenChange` listeners above compare against within the same flush.
      const isOpen = store.select('open');
      if (isOpen) {
        openSessionParentNodeId = store.select('popupParentNodeId');
      }
      const eventDetails: MenuNodeOpenChangeDetails = {
        open: isOpen,
        nodeId: store.select('popupNodeId'),
        parentNodeId: isOpen
          ? openSessionParentNodeId
          : (openSessionParentNodeId ?? store.select('popupParentNodeId')),
        reason: store.select('lastOpenChangeReason'),
      };

      getMenuTreeEvents(current.tree).emit('nodeOpenChange', eventDetails);
    },
  );

  useTriggerSwitchTransition({
    store,
    get domReference() {
      return domReference();
    },
    get positionerElement() {
      return positionerElement();
    },
    get open() {
      return open();
    },
  });

  const menubarModal = () => {
    const currentParent = parent();
    return currentParent.type === 'menubar' && currentParent.context.modal;
  };
  const popupModal = () => modal() && lastOpenChangeReason() !== REASONS.triggerHover;

  useAnchoredPopupScrollLock(
    () => open() && (menubarModal() || popupModal()),
    () => openMethod() === 'touch',
    positionerElement,
    triggerElement,
  );

  const shouldRenderBackdrop = createMemo(() => {
    const currentParent = parent();
    return (
      mounted() &&
      currentParent.type !== 'menu' &&
      ((currentParent.type !== 'menubar' &&
        modal() &&
        lastOpenChangeReason() !== REASONS.triggerHover) ||
        (currentParent.type === 'menubar' && currentParent.context.modal))
    );
  });

  // cuts a hole in the backdrop to allow pointer interaction with the menubar or dropdown menu
  // trigger element
  const backdropCutout = createMemo((): Element | null => {
    const currentParent = parent();
    if (currentParent.type === 'menubar') {
      return currentParent.context.contentElement;
    }
    if (currentParent.type === undefined) {
      return triggerElement();
    }
    return null;
  });

  const positionerContext: MenuPositionerContext = {
    side: positioner.side,
    align: positioner.align,
    arrowRef: positioner.arrowRef,
    arrowUncentered: positioner.arrowUncentered,
    arrowStyles: positioner.arrowStyles,
    context: positioner.context,
  };

  return (
    <MenuPositionerContext value={positionerContext}>
      <IsolateChildren>
        <Show when={shouldRenderBackdrop()}>
          <InternalBackdrop
            ref={(el: HTMLDivElement | null) => {
              const currentParent = untrack(parent);
              if (
                currentParent.type === 'context-menu' ||
                currentParent.type === 'nested-context-menu'
              ) {
                currentParent.context.internalBackdropRef.current = el;
              }
            }}
            inert={!open()}
            cutout={backdropCutout()}
          />
        </Show>
        <PopupTreeNode id={floatingNodeId()}>
          <CompositeList
            elementsRef={store.context.itemDomElements}
            labelsRef={store.context.itemLabels}
            onMapChange={syncHighlightedItem}
          >
            {renderElement()}
          </CompositeList>
        </PopupTreeNode>
      </IsolateChildren>
    </MenuPositionerContext>
  );
}

export interface MenuPositionerState {
  /**
   * Whether the menu is currently open.
   */
  open: boolean;
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side;
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align;
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean;
  /**
   * Whether the component is nested.
   */
  nested: boolean;
  /**
   * Whether CSS transitions should be disabled.
   */
  instant: string | undefined;
}

export interface MenuPositionerProps
  extends
    Omit<UseAnchorPositioningSharedParameters, 'side' | 'align'>,
    BaseUIComponentProps<'div', MenuPositionerState> {
  /**
   * How to align the popup relative to the specified side.
   *
   * Submenus and menubars default to `'start'`.
   * @default 'center'
   */
  align?: UseAnchorPositioningSharedParameters['align'] | undefined;
  /**
   * Which side of the anchor element to align the popup against.
   * May automatically change to avoid collisions.
   *
   * Submenus and vertical menubars default to `'inline-end'`.
   * @default 'bottom'
   */
  side?: UseAnchorPositioningSharedParameters['side'] | undefined;
}

export namespace MenuPositioner {
  export type State = MenuPositionerState;
  export type Props = MenuPositionerProps;
}
