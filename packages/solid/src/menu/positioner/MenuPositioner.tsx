import {
  createEffect,
  createMemo,
  createRenderEffect,
  omit,
  onCleanup,
  untrack,
  Show,
} from 'solid-js';
import type { JSX } from '@solidjs/web';
import { FloatingNode } from '../../floating-ui-react';
import { MenuPositionerContext } from './MenuPositionerContext';
import { useMenuRootContext } from '../root/MenuRootContext';
import type { MenuRoot } from '../root/MenuRoot';
import {
  useAnchorPositioning,
  type Align,
  type Side,
  type UseAnchorPositioningSharedParameters,
} from '../../internals/legacyUseAnchorPositioning';
import type { BaseUIComponentProps } from '../../internals/types';
import { CompositeList } from '../../internals/composite/list/CompositeList';
import { InternalBackdrop } from '../../utils/InternalBackdrop';
import { useMenuPortalContext } from '../portal/MenuPortalContext';
import { DROPDOWN_COLLISION_AVOIDANCE, POPUP_COLLISION_AVOIDANCE } from '../../internals/constants';
import { useContextMenuRootContext } from '../../context-menu/root/ContextMenuRootContext';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import type { MenuOpenEventDetails } from '../utils/types';
import { useAnimationsFinished } from '../../internals/useAnimationsFinished';
import { usePositioner } from '../../utils/usePositioner';
import { useAnchoredPopupScrollLock } from '../../utils/useAnchoredPopupScrollLock';
import { useTimeout } from '../../solid-utils/timers';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

/**
 * Positions the menu popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuPositioner(componentProps: MenuPositioner.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'anchor',
    'positionMethod',
    'className',
    'class',
    'render',
    'side',
    'align',
    'sideOffset',
    'alignOffset',
    'collisionBoundary',
    'collisionPadding',
    'arrowPadding',
    'sticky',
    'disableAnchorTracking',
    'collisionAvoidance',
    'style',
    'ref',
  );

  const { store } = useMenuRootContext();

  const keepMounted = useMenuPortalContext();
  const contextMenuContext = useContextMenuRootContext(true);

  const parent = store.useState('parent');
  const floatingRootContext = store.state.floatingRootContext;
  const floatingTreeRoot = untrack(() => store.select('floatingTreeRoot'));
  const mounted = store.useState('mounted');
  const open = store.useState('open');
  const modal = store.useState('modal');
  const openMethod = store.useState('openMethod');
  const triggerElement = store.useState('activeTriggerElement');
  const transitionStatus = store.useState('transitionStatus');
  const positionerElement = store.useState('positionerElement');
  const instantType = store.useState('instantType');
  const adaptiveOrigin = store.useState('adaptiveOrigin');
  const lastOpenChangeReason = store.useState('lastOpenChangeReason');
  const floatingNodeId = store.useState('floatingNodeId');
  const floatingParentNodeId = store.useState('floatingParentNodeId');
  const domReference = floatingRootContext.useState('domReferenceElement');

  const previousTriggerRef: { current: Element | null } = { current: null };
  const runOnceAnimationsFinish = useAnimationsFinished({
    get current() {
      return positionerElement();
    },
    set current(_value) {
      // store-managed
    },
  });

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
    return componentProps.sideOffset ?? 0;
  };

  const alignOffset = () => {
    if (usesContextMenuOffsets()) {
      return componentProps.alignOffset ?? 2;
    }
    return componentProps.alignOffset ?? 0;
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
    if (parent().type === 'menu') {
      return componentProps.collisionAvoidance ?? POPUP_COLLISION_AVOIDANCE;
    }
    return componentProps.collisionAvoidance ?? DROPDOWN_COLLISION_AVOIDANCE;
  };

  const positioner = useAnchorPositioning({
    get anchor() {
      return anchor();
    },
    floatingRootContext,
    get positionMethod() {
      return contextMenuContext ? 'fixed' : (componentProps.positionMethod ?? 'absolute');
    },
    get mounted() {
      return mounted();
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
      return isContextMenuParent() ? 0 : (componentProps.arrowPadding ?? 5);
    },
    get collisionBoundary() {
      return componentProps.collisionBoundary ?? 'clipping-ancestors';
    },
    get collisionPadding() {
      return componentProps.collisionPadding ?? 5;
    },
    get sticky() {
      return componentProps.sticky ?? false;
    },
    get nodeId() {
      return floatingNodeId();
    },
    get keepMounted() {
      return keepMounted();
    },
    get disableAnchorTracking() {
      return componentProps.disableAnchorTracking ?? false;
    },
    get collisionAvoidance() {
      return collisionAvoidance();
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
    externalTree: floatingTreeRoot,
    get adaptiveOrigin() {
      return adaptiveOrigin();
    },
  });

  // Registered once with live store reads: in React the listener closures are re-created
  // in effect order before the emit effect re-runs, but Solid gives no such ordering
  // guarantee between sibling effects, so a captured `floatingNodeId` could be stale when
  // the same flush both updates it and emits `menuopenchange` (a spurious self-close).
  function onMenuOpenChange(details: MenuOpenEventDetails) {
    const nodeId = store.select('floatingNodeId');
    if (details.open) {
      if (details.parentNodeId === nodeId) {
        store.set('hoverEnabled', false);
      }
      if (
        details.nodeId !== nodeId &&
        details.parentNodeId === store.select('floatingParentNodeId')
      ) {
        store.setOpen(false, createChangeEventDetails(REASONS.siblingOpen));
      }
    }
  }

  floatingTreeRoot.events.on('menuopenchange', onMenuOpenChange);
  void onCleanup(() => {
    floatingTreeRoot.events.off('menuopenchange', onMenuOpenChange);
  });

  function onParentClose(details: MenuOpenEventDetails) {
    const parentNodeId = store.select('floatingParentNodeId');
    if (parentNodeId == null) {
      return;
    }

    if (details.open || details.nodeId !== parentNodeId) {
      return;
    }

    const reason: MenuRoot.ChangeEventReason = details.reason ?? REASONS.siblingOpen;
    store.setOpen(false, createChangeEventDetails(reason));
  }

  floatingTreeRoot.events.on('menuopenchange', onParentClose);
  void onCleanup(() => {
    floatingTreeRoot.events.off('menuopenchange', onParentClose);
  });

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
  function onItemHover(event: { nodeId: string | undefined; target: Element | null }) {
    // If an item within our parent menu is hovered, and this menu's trigger is not that item,
    // close this submenu. This ensures hovering a different item in the parent closes other
    // branches.
    if (!store.select('open') || event.nodeId !== store.select('floatingParentNodeId')) {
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

  floatingTreeRoot.events.on('itemhover', onItemHover);
  void onCleanup(() => {
    floatingTreeRoot.events.off('itemhover', onItemHover);
  });

  createEffect(
    () => ({
      open: open(),
      floatingNodeId: floatingNodeId(),
      floatingParentNodeId: floatingParentNodeId(),
    }),
    (current) => {
      // Live reads so the emitted ids can never disagree with the store state that the
      // `menuopenchange` listeners above compare against within the same flush.
      const eventDetails: MenuOpenEventDetails = {
        open: store.select('open'),
        nodeId: store.select('floatingNodeId'),
        parentNodeId: store.select('floatingParentNodeId'),
        reason: store.select('lastOpenChangeReason'),
      };

      floatingTreeRoot.events.emit('menuopenchange', eventDetails);
    },
  );

  // Keep positioner transition behavior aligned with Popover when switching detached triggers.
  createRenderEffect(
    () => domReference(),
    (currentTrigger) => {
      const previousTrigger = previousTriggerRef.current;

      if (currentTrigger) {
        previousTriggerRef.current = currentTrigger;
      }

      if (previousTrigger && currentTrigger && currentTrigger !== previousTrigger) {
        store.set('instantType', undefined);

        const abortController = new AbortController();
        runOnceAnimationsFinish(() => {
          store.set('instantType', 'trigger-change');
        }, abortController.signal);

        return () => {
          abortController.abort();
        };
      }

      return undefined;
    },
  );

  const state: MenuPositionerState = {
    get open() {
      return open();
    },
    get side() {
      return positioner.side();
    },
    get align() {
      return positioner.align();
    },
    get anchorHidden() {
      return positioner.anchorHidden();
    },
    get nested() {
      return parent().type === 'menu';
    },
    get instant() {
      return instantType();
    },
  };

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

  const setPositionerElement = store.useStateSetter('positionerElement');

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
        <FloatingNode id={floatingNodeId()}>
          <CompositeList
            elementsRef={store.context.itemDomElements}
            labelsRef={store.context.itemLabels}
          >
            {usePositioner(componentProps, state, {
              get styles() {
                return positioner.positionerStyles();
              },
              get transitionStatus() {
                return transitionStatus();
              },
              props: elementProps,
              refs: [setPositionerElement],
              get hidden() {
                return !mounted();
              },
              get inert() {
                return !open();
              },
            })}
          </CompositeList>
        </FloatingNode>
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
  extends UseAnchorPositioningSharedParameters, BaseUIComponentProps<'div', MenuPositionerState> {}

export namespace MenuPositioner {
  export type State = MenuPositionerState;
  export type Props = MenuPositionerProps;
}
