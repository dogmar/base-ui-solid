/* eslint-disable react/jsx-fragments */
import { createEffect, createMemo, createRenderEffect, onCleanup, untrack, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { EMPTY_ARRAY, EMPTY_OBJECT } from '../../base-utils/empty';
import {
  FloatingTree,
  useDismiss,
  useFloatingNodeId,
  useFloatingParentNodeId,
  useListNavigation,
  useTypeahead,
} from '../../floating-ui-react';
import { MenuRootContext, useMenuRootContext } from './MenuRootContext';
import { MenubarContext, useMenubarContext } from '../../menubar/MenubarContext';
import { TYPEAHEAD_RESET_MS } from '../../internals/constants';
import { useDirection } from '../../internals/direction-context/DirectionContext';
import { useOpenInteractionType } from '../../utils/useOpenInteractionType';
import {
  createChangeEventDetails,
  type BaseUIChangeEventDetails,
} from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import {
  ContextMenuRootContext,
  useContextMenuRootContext,
} from '../../context-menu/root/ContextMenuRootContext';
import { mergeProps } from '../../merge-props';
import { useAnimationsFinished } from '../../internals/useAnimationsFinished';
import { MenuStore, type State as MenuStoreState } from '../store/MenuStore';
import { MenuHandle } from '../store/MenuHandle';
import {
  attachPreventUnmountOnClose,
  FOCUSABLE_POPUP_PROPS,
  PayloadChildRenderFunction,
  createPopupOpenState,
  PopupHandleAttachment,
  useImplicitActiveTrigger,
  useOpenStateTransitions,
  usePopupInteractionProps,
  usePopupRootStore,
} from '../../utils/legacy-popups';
import { useMenuSubmenuRootContext } from '../submenu-root/MenuSubmenuRootContext';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { applyRef, type RefObject } from '../../solid-utils/refs';
import { useTimeout } from '../../solid-utils/timers';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import type { HTMLProps } from '../../internals/types';

/**
 * Groups all parts of the menu.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuRoot<Payload = unknown>(props: MenuRoot.Props<Payload>): JSX.Element {
  const loopFocus = () => props.loopFocus ?? true;
  const orientation = () => props.orientation ?? 'vertical';
  const highlightItemOnHover = () => props.highlightItemOnHover ?? true;
  const disabledProp = () => props.disabled ?? false;

  const contextMenuContext = useContextMenuRootContext(true);
  const parentMenuRootContext = useMenuRootContext(true);
  const menubarContext = useMenubarContext(true);
  const isSubmenu = useMenuSubmenuRootContext();

  // Contexts are resolved once per component lifetime in Solid, so this is a
  // plain computation rather than a memo.
  const parentFromContext: MenuParent = (() => {
    if (isSubmenu && parentMenuRootContext) {
      return {
        type: 'menu' as const,
        store: parentMenuRootContext.store,
      };
    }

    if (menubarContext) {
      return {
        type: 'menubar' as const,
        context: menubarContext,
      };
    }

    // Ensure this is not a Menu nested inside ContextMenu.Trigger.
    // ContextMenu parentContext is always undefined as ContextMenu.Root is instantiated with
    // <MenuRootContext value={undefined}>
    if (contextMenuContext && !parentMenuRootContext) {
      return {
        type: 'context-menu' as const,
        context: contextMenuContext,
      };
    }

    return {
      type: undefined,
    };
  })();

  const parentMenuStore = parentFromContext.type === 'menu' ? parentFromContext.store : undefined;
  // An initially open submenu should animate in only when the user watches it appear, i.e. when
  // its subtree mounts because the parent popup is playing its own enter transition. A parent
  // that was `defaultOpen` at page load never passes through `'starting'`, and under a
  // `keepMounted` parent these initializers run at page load while the parent's status is still
  // `undefined` — in both cases the submenu is page-load content that must not animate. Gated on
  // being open at mount so a closed submenu doesn't seed `instantType` it would never clear. Read
  // during setup only — consumed exclusively by setup-time initializers below.
  const animateInitialOpen = untrack(
    () =>
      (props.open ?? props.defaultOpen ?? false) &&
      parentMenuStore?.state.transitionStatus === 'starting',
  );

  // Mirror an instantly-opened parent (e.g. keyboard click) so `[data-instant]` styling
  // suppresses the enter transition on both popups or neither. Captured once —
  // `animateInitialOpen` is only meaningful during setup.
  const seededInstantType = animateInitialOpen ? parentMenuStore?.state.instantType : undefined;

  // `rootId` mirrors the React `useId()` value.
  const rootId = useBaseUiId();

  // The store is owned by this Root instance and created exactly once. It is not tied to the
  // handle: the handle attaches to it, so swapping the handle re-attaches rather than recreating
  // state. Default values are only initial values; controlled values and root state are synced
  // after creation. Unlike other popups, Menu wires open changes through a `setOpen` event relayed
  // by the store, handled below.
  const store = usePopupRootStore(
    (floatingId, nested) =>
      new MenuStore<Payload>(
        untrack(() => ({
          open: props.defaultOpen ?? false,
          openProp: props.open,
          activeTriggerId: props.defaultTriggerId ?? null,
          triggerIdProp: props.triggerId,
          parent: parentFromContext,
          disabled: disabledProp(),
          highlightItemOnHover: highlightItemOnHover(),
          modal: parentFromContext.type === undefined ? props.modal : undefined,
          rootId: rootId(),
          instantType: seededInstantType,
        })),
        floatingId,
        nested,
      ),
  );

  store.useControlledProp('openProp', () => props.open);
  store.useControlledProp('triggerIdProp', () => props.triggerId);

  store.useContextCallback('onOpenChangeComplete', () => props.onOpenChangeComplete);

  // `floatingId` is generated inside `usePopupRootStore` and stored on the store.
  const floatingId = untrack(() => store.state.floatingId);

  const floatingParentNodeIdFromContext = useFloatingParentNodeId();
  const nestedFromContext = floatingParentNodeIdFromContext != null;

  // The current floating tree. For submenus it comes from the parent store (fixed at creation
  // through `parent`); a root driven by a detached trigger has that trigger's tree (e.g. a
  // menubar's) forwarded into the store at open, so reads must stay reactive — mirroring React's
  // `store.useState('floatingTreeRoot')`. The tree-scoped subtree below is re-created when the
  // tree changes.
  const floatingTreeRoot = store.useState('floatingTreeRoot');
  // The node registration and the nested interaction hooks below bind once, which is safe: they
  // only matter for nested menus (submenus), whose tree is settled before this component runs
  // (a submenu subtree is re-created by its root menu's tree-keyed scope when the tree changes).
  const initialFloatingTreeRoot = untrack(floatingTreeRoot);
  const floatingNodeIdFromContext = useFloatingNodeId(initialFloatingTreeRoot);

  const open = store.useState('open');
  const activeTriggerElement = store.useState('activeTriggerElement');
  const positionerElement = store.useState('positionerElement');
  const hoverEnabled = store.useState('hoverEnabled');
  const disabled = store.useState('disabled');
  const lastOpenChangeReason = store.useState('lastOpenChangeReason');
  const parent = store.useState('parent');

  const activeIndex = store.useState('activeIndex');
  const payload = store.useState('payload') as () => Payload | undefined;
  const floatingParentNodeId = store.useState('floatingParentNodeId');

  const openEventRef: { current: Event | null } = { current: null };
  const allowOutsidePressDismissalRef = {
    current: parentFromContext.type !== 'context-menu',
  };
  const allowOutsidePressDismissalTimeout = useTimeout();
  const allowTouchToCloseRef = { current: true };
  const allowTouchToCloseTimeout = useTimeout();

  const nested = () => floatingParentNodeId() != null;

  if (process.env.NODE_ENV !== 'production') {
    createRenderEffect(
      () => ({ parentType: parent().type, modal: props.modal }),
      (current) => {
        if (current.parentType !== undefined && current.modal !== undefined) {
          console.warn(
            'Base UI: The `modal` prop is not supported on nested menus. It will be ignored.',
          );
        }
      },
    );
  }

  const { openMethod, triggerProps: interactionTypeProps } = useOpenInteractionType(open);

  store.useSyncedValues({
    get disabled() {
      return disabledProp();
    },
    get highlightItemOnHover() {
      return highlightItemOnHover();
    },
    get modal() {
      return parent().type === undefined ? props.modal : undefined;
    },
    get openMethod() {
      return openMethod();
    },
    get rootId() {
      return rootId();
    },
  });

  useImplicitActiveTrigger(store);
  const { forceUnmount, transitionStatus } = useOpenStateTransitions(
    open,
    store,
    () => {
      store.set('allowMouseEnter', false);
    },
    animateInitialOpen,
  );

  const runOnceAnimationsFinish = useAnimationsFinished(store.context.popupRef);

  // An inherited `instantType` is only for the initial reveal. A later controlled `open` flip
  // bypasses `setOpen`, so nothing would reset it and `[data-instant]` would wrongly suppress
  // every subsequent transition. Clear it once the enter phase settles, unless an interactive
  // open change already replaced it.
  if (seededInstantType !== undefined) {
    createEffect(
      () => ({ open: open(), transitionStatus: transitionStatus() }),
      (current) => {
        const clearSeededInstantType = () => {
          if (store.state.instantType === seededInstantType) {
            store.set('instantType', undefined);
          }
        };

        // A controlled close can interrupt the initial enter before the animations-finished
        // cleanup below fires (its abort cancels the pending callback, and a closed popup
        // schedules no new one). Nothing is left to protect once closing starts — the exit's
        // suppression was already decided at its trigger commit — so clear now or the next reopen
        // renders a stale `[data-instant]`.
        if (!current.open) {
          clearSeededInstantType();
          return undefined;
        }

        if (current.transitionStatus !== undefined) {
          return undefined;
        }

        // With no popup element (e.g. its subtree is suspended or waiting on data), there is no
        // enter transition to protect, and `useAnimationsFinished` would return without invoking
        // the callback. Clear immediately: a popup that appears after the reveal settles is
        // page-load-like content.
        if (store.context.popupRef.current == null) {
          clearSeededInstantType();
          return undefined;
        }

        const abortController = new AbortController();
        runOnceAnimationsFinish(clearSeededInstantType, abortController.signal);

        return () => {
          abortController.abort();
        };
      },
    );
  }

  // In the React version this is a layout effect; context values and node ids are available
  // synchronously during setup in Solid, so the store is seeded before children render.
  untrack(() => {
    if (contextMenuContext && !parentMenuRootContext) {
      // This is a context menu root.
      // It doesn't support detached triggers yet, so we have to sync the parent context manually.
      store.update({
        parent: {
          type: 'context-menu',
          context: contextMenuContext,
        },
        floatingNodeId: floatingNodeIdFromContext,
        floatingParentNodeId: floatingParentNodeIdFromContext,
      });
    } else if (parentMenuRootContext) {
      store.update({
        floatingNodeId: floatingNodeIdFromContext,
        floatingParentNodeId: floatingParentNodeIdFromContext,
      });
    }
  });

  createEffect(
    () => ({ open: open(), parentType: parent().type }),
    (current) => {
      if (!current.open) {
        openEventRef.current = null;
      }

      if (current.parentType !== 'context-menu') {
        return;
      }

      if (!current.open) {
        allowOutsidePressDismissalTimeout.clear();
        allowOutsidePressDismissalRef.current = false;
        return;
      }

      // With `mousedown` outside press events and long press touch input, there
      // needs to be a grace period after opening to ensure the dismissal event
      // doesn't fire immediately after open.
      allowOutsidePressDismissalTimeout.start(500, () => {
        allowOutsidePressDismissalRef.current = true;
      });
    },
  );

  createRenderEffect(
    () => ({ open: open(), hoverEnabled: hoverEnabled() }),
    (current) => {
      if (!current.open && !current.hoverEnabled) {
        store.set('hoverEnabled', true);
      }
    },
  );

  const setOpen = (
    nextOpen: boolean,
    eventDetails: Omit<MenuRoot.ChangeEventDetails, 'preventUnmountOnClose'>,
  ) => {
    const reason = eventDetails.reason;

    // Read the store directly, as relayed tree events and stale hover timers can request
    // a close after the state changed but before dependent effects ran.
    if (!nextOpen && !store.select('open')) {
      return;
    }

    const currentActiveTriggerElement = store.select('activeTriggerElement');

    if (
      store.select('open') === nextOpen &&
      eventDetails.trigger === currentActiveTriggerElement &&
      store.select('lastOpenChangeReason') === reason
    ) {
      return;
    }

    const shouldPreventUnmountOnClose = attachPreventUnmountOnClose(
      eventDetails as MenuRoot.ChangeEventDetails,
    );

    // Do not immediately reset the activeTriggerId to allow
    // exit animations to play and focus to be returned correctly.
    if (!nextOpen && eventDetails.trigger == null) {
      eventDetails.trigger = currentActiveTriggerElement ?? undefined;
    }

    untrack(() => props.onOpenChange)?.(nextOpen, eventDetails as MenuRoot.ChangeEventDetails);

    if (eventDetails.isCanceled) {
      return;
    }

    store.state.floatingRootContext.dispatchOpenChange(nextOpen, eventDetails);

    const nativeEvent = eventDetails.event as Event;
    if (
      nextOpen === false &&
      nativeEvent?.type === 'click' &&
      (nativeEvent as PointerEvent).pointerType === 'touch' &&
      !allowTouchToCloseRef.current
    ) {
      return;
    }

    // Prevent the menu from closing on mobile devices that have a delayed click event.
    // In some cases the menu, when tapped, will fire the focus event first and then the click
    // event. Without this guard, the menu will close immediately after opening.
    if (nextOpen && reason === REASONS.triggerFocus) {
      allowTouchToCloseRef.current = false;
      allowTouchToCloseTimeout.start(300, () => {
        allowTouchToCloseRef.current = true;
      });
    } else {
      allowTouchToCloseRef.current = true;
      allowTouchToCloseTimeout.clear();
    }

    // Keyboard and assistive-technology activations produce `detail === 0` clicks;
    // mouse-gesture clicks (including the synthesized drag-release click from
    // `useMenuItemCommonProps`) carry `detail >= 1`.
    const isKeyboardClick =
      (reason === REASONS.triggerPress || reason === REASONS.itemPress) &&
      (nativeEvent as MouseEvent).detail === 0;
    const isDismissClose = !nextOpen && (reason === REASONS.escapeKey || reason == null);

    openEventRef.current = eventDetails.event ?? null;

    const popupOpenState = createPopupOpenState(
      store.state,
      nextOpen,
      eventDetails.trigger,
      shouldPreventUnmountOnClose(),
    ) as ReturnType<typeof createPopupOpenState> & {
      openChangeReason: MenuRoot.ChangeEventReason | null;
      instantType: MenuStoreState<Payload>['instantType'];
    };

    popupOpenState.openChangeReason = reason;

    const currentParent = store.select('parent');

    if (
      currentParent.type === 'menubar' &&
      (reason === REASONS.triggerFocus ||
        reason === REASONS.focusOut ||
        reason === REASONS.triggerHover ||
        reason === REASONS.listNavigation ||
        reason === REASONS.siblingOpen)
    ) {
      popupOpenState.instantType = 'group';
    } else if (isKeyboardClick || isDismissClose) {
      popupOpenState.instantType = isKeyboardClick ? 'click' : 'dismiss';
    } else {
      popupOpenState.instantType = undefined;
    }

    store.update(popupOpenState);
  };

  // `usePopupRootStore` already wired `useSyncedFloatingRootContext` with the store's `setOpen`,
  // which emits `setOpen` events through the floating root context; handle them here. Registered
  // during setup so emits from imperative `MenuHandle.open()` calls made while this root mounts
  // are received instead of being silently dropped.
  const floatingRootContext = store.state.floatingRootContext;
  const floatingEvents = floatingRootContext.context.events;

  const handleSetOpenEvent = ({
    open: nextOpen,
    eventDetails,
  }: {
    open: boolean;
    eventDetails: MenuRoot.ChangeEventDetails;
  }) => setOpen(nextOpen, eventDetails);

  floatingEvents.on('setOpen', handleSetOpenEvent);
  void onCleanup(() => {
    floatingEvents.off('setOpen', handleSetOpenEvent);
  });

  const handleImperativeClose = () => {
    store.setOpen(false, createChangeEventDetails(REASONS.imperativeAction));
  };

  const actions: MenuRoot.Actions = {
    unmount: forceUnmount,
    close: handleImperativeClose,
  };

  createRenderEffect(
    () => props.actionsRef,
    (actionsRef) => {
      if (actionsRef) {
        applyRef(actionsRef, actions);
        return () => applyRef(actionsRef, null);
      }
      return undefined;
    },
  );
  void onCleanup(() => {
    const actionsRef = untrack(() => props.actionsRef);
    if (actionsRef && actionsRef.current === actions) {
      applyRef(actionsRef, null);
    }
  });

  let ctx: ContextMenuRootContext | undefined;
  if (parentFromContext.type === 'context-menu') {
    ctx = parentFromContext.context;
  }

  if (ctx) {
    const contextMenuCtx = ctx;
    createRenderEffect(positionerElement, (element) => {
      contextMenuCtx.positionerRef.current = element;
    });
    contextMenuCtx.actionsRef.current = { setOpen };
    void onCleanup(() => {
      contextMenuCtx.actionsRef.current = null;
      contextMenuCtx.positionerRef.current = null;
    });
  }

  const dismiss = useDismiss(floatingRootContext, {
    get enabled() {
      return !disabled();
    },
    get bubbles() {
      return { escapeKey: (props.closeParentOnEsc ?? false) && parent().type === 'menu' };
    },
    outsidePress() {
      if (
        store.select('parent').type !== 'context-menu' ||
        openEventRef.current?.type === 'contextmenu'
      ) {
        return true;
      }

      return allowOutsidePressDismissalRef.current;
    },
    externalTree: nestedFromContext ? initialFloatingTreeRoot : undefined,
  });

  const direction = useDirection();

  const setActiveIndex = (index: number | null) => {
    if (store.select('activeIndex') === index) {
      return;
    }
    store.set('activeIndex', index);
  };

  const listNavigation = useListNavigation(floatingRootContext, {
    get enabled() {
      return !disabled();
    },
    listRef: store.context.itemDomElements,
    get activeIndex() {
      return activeIndex();
    },
    get nested() {
      return parent().type !== undefined;
    },
    get loopFocus() {
      return loopFocus();
    },
    get orientation() {
      return orientation();
    },
    get parentOrientation() {
      const currentParent = parent();
      return currentParent.type === 'menubar' ? currentParent.context.orientation : undefined;
    },
    get rtl() {
      return direction() === 'rtl';
    },
    disabledIndices: EMPTY_ARRAY as ReadonlyArray<number>,
    onNavigate: setActiveIndex,
    get openOnArrowKeyDown() {
      return parent().type !== 'context-menu';
    },
    externalTree: nestedFromContext ? initialFloatingTreeRoot : undefined,
    get focusItemOnHover() {
      return highlightItemOnHover();
    },
  });

  const onTyping = (nextTyping: boolean) => {
    store.context.typingRef.current = nextTyping;
  };

  const typeahead = useTypeahead(floatingRootContext, {
    get enabled() {
      return !disabled();
    },
    listRef: store.context.itemLabels,
    elementsRef: store.context.itemDomElements,
    get activeIndex() {
      return activeIndex();
    },
    resetMs: TYPEAHEAD_RESET_MS,
    onMatch: (index) => {
      if (store.select('open') && index !== store.select('activeIndex')) {
        store.set('activeIndex', index);
      }
    },
    onTyping,
  });

  const activeTriggerProps = createMemo(() => {
    const mergedProps = mergeProps(
      typeahead.reference,
      listNavigation.reference,
      dismiss.reference,
      {
        onMouseMove() {
          store.set('allowMouseEnter', true);
        },
      },
      interactionTypeProps,
    );

    mergedProps['aria-haspopup'] = 'menu';
    mergedProps['aria-expanded'] = open() ? 'true' : 'false';

    return mergedProps;
  });

  const inactiveTriggerProps = createMemo(() => {
    const mergedProps = mergeProps(listNavigation.trigger, dismiss.trigger, interactionTypeProps);

    mergedProps['aria-haspopup'] = 'menu';
    mergedProps['aria-expanded'] = 'false';

    return mergedProps;
  });

  // The initial render has no store subscribers yet. Seed these props before triggers render so
  // the synchronization effect below doesn't force every trigger to re-resolve in the first pass.
  untrack(() => {
    store.update({ inactiveTriggerProps: inactiveTriggerProps() });
  });

  const popupProps = createMemo(() =>
    mergeProps(
      FOCUSABLE_POPUP_PROPS,
      {
        id: floatingId,
        role: 'menu' as const,
        // `menu` is implicitly vertical, so only the non-default value needs to be rendered.
        'aria-orientation': orientation() === 'horizontal' ? ('horizontal' as const) : undefined,
        'aria-labelledby': activeTriggerElement()?.id,
        onMouseMove() {
          store.set('allowMouseEnter', true);
          if (store.select('parent').type === 'menu') {
            store.set('hoverEnabled', false);
          }
        },
        onClick() {
          if (store.select('hoverEnabled')) {
            store.set('hoverEnabled', false);
          }
        },
        onKeyDown(event: KeyboardEvent) {
          // The Menubar's CompositeRoot captures keyboard events via
          // event delegation. This works well when Menu.Root is nested inside Menubar,
          // but with detached triggers we need to manually forward the event to the CompositeRoot.
          const relay = store.select('keyboardEventRelay');
          if (relay && !event.cancelBubble) {
            relay(event);
          }
        },
      },
      typeahead.floating,
      listNavigation.floating,
      dismiss.floating,
    ),
  );

  const itemProps = createMemo(
    () => (listNavigation.item as HTMLProps | undefined) ?? EMPTY_OBJECT,
  );

  usePopupInteractionProps(store, {
    get activeTriggerProps() {
      return activeTriggerProps();
    },
    get inactiveTriggerProps() {
      return inactiveTriggerProps();
    },
    get popupProps() {
      return popupProps();
    },
    get itemProps() {
      return itemProps();
    },
  });

  const context: MenuRootContext<Payload> = {
    store,
    parent: parentFromContext,
  };

  const resolveChildren = (): JSX.Element => {
    // Read `props.children` exactly once: the compiled children getter
    // instantiates the subtree per access, and a discarded extra copy keeps
    // its effects alive, fighting the rendered copy over store state.
    const children = untrack(() => props.children);
    if (typeof children === 'function') {
      return (children as PayloadChildRenderFunction<Payload>)({
        get payload() {
          return payload();
        },
      });
    }
    return children as JSX.Element;
  };

  // Created on the first resolution of the provider's children (so the subtree still sees
  // `MenuRootContext`), then cached: the `FloatingTree` wrapper below makes the provider's
  // children getter re-runnable from the surrounding insertion scope, and a non-cached
  // `IsolateChildren`/`resolveChildren()` pair would be re-created (not just re-read) on each
  // such re-resolution, looping popup mounts. The tree-keyed `Show` below resets the cache when
  // the floating tree changes: the previous subtree is disposed with its branch, so the new
  // branch must create a fresh one instead of re-reading the disposed instance.
  let innerCreated = false;
  let innerCache: JSX.Element;
  const renderInner = (): JSX.Element => {
    if (!innerCreated) {
      innerCreated = true;
      innerCache = <IsolateChildren>{resolveChildren()}</IsolateChildren>;
    }
    return innerCache;
  };

  const renderContent = (): JSX.Element => (
    <MenuRootContext value={context as MenuRootContext}>{renderInner()}</MenuRootContext>
  );

  // Kept outside the tree-keyed scope below: re-creating the attachment would detach and
  // re-attach the root's store mid-open, churning the handle's attachment stack that detached
  // triggers follow. Rendered before the user children so its render effect runs first.
  const handleAttachment = (
    <Show when={props.handle}>
      {(handle) => <PopupHandleAttachment handle={handle()} store={store} />}
    </Show>
  );

  if (parentFromContext.type === undefined || parentFromContext.type === 'context-menu') {
    // Set up a FloatingTree to provide the context to nested menus. A detached trigger forwards
    // its own tree (e.g. the menubar's) into the store at open; React re-reads the store value
    // on every render, so the Solid port re-creates the tree-scoped subtree when the tree
    // changes. Everything inside then re-captures the current tree at setup, keeping the tree
    // the popup's focus manager walks identical to the one nested submenus register in.
    return (
      <>
        {handleAttachment}
        <Show keyed when={floatingTreeRoot()}>
          {(tree) => {
            // A new branch disposed the previous subtree; force a fresh creation bound to the
            // new tree.
            innerCreated = false;
            return <FloatingTree externalTree={tree}>{renderContent()}</FloatingTree>;
          }}
        </Show>
      </>
    );
  }

  return (
    <>
      {handleAttachment}
      {renderContent()}
    </>
  );
}

export interface MenuRootState {}

export interface MenuRootProps<Payload = unknown> {
  /**
   * Whether the menu is initially open.
   *
   * To render a controlled menu, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined;
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined;
  /**
   * Whether moving the pointer over items should highlight them.
   * Disabling this prop allows CSS `:hover` to be differentiated from the `:focus` (`data-highlighted`) state.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined;
  /**
   * Determines if the menu enters a modal state when open.
   * - `true`: user interaction is limited to the menu: document page scroll is locked and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   *
   * On touch devices, a `true` modal blocks outside taps but leaves the page scrollable unless the popup spans nearly the full viewport width, matching native iOS behavior.
   *
   * Nested menus ignore this prop, and menus opened by hover are never modal.
   * @default true
   */
  modal?: boolean | undefined;
  /**
   * Event handler called when the menu is opened or closed.
   */
  onOpenChange?: ((open: boolean, eventDetails: MenuRoot.ChangeEventDetails) => void) | undefined;
  /**
   * Event handler called after any animations complete when the menu is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined;
  /**
   * Whether the menu is currently open.
   */
  open?: boolean | undefined;
  /**
   * The visual orientation of the menu.
   * Controls whether roving focus uses up/down or left/right arrow keys.
   * @default 'vertical'
   */
  orientation?: MenuRoot.Orientation | undefined;
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * When in a submenu, determines whether pressing the Escape key
   * closes the entire menu, or only the current child menu.
   * @default false
   */
  closeParentOnEsc?: boolean | undefined;
  /**
   * A ref to imperative actions.
   * - `unmount`: Manually unmounts the menu.
   *   Call this after any externally controlled closing animation finishes.
   * - `close`: When specified, the menu can be closed imperatively.
   */
  actionsRef?: RefObject<MenuRoot.Actions | null> | undefined;
  /**
   * ID of the trigger that the menu is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled menu.
   * There's no need to specify this prop when the menu is uncontrolled (that is, when the `open` prop is not set).
   */
  triggerId?: string | null | undefined;
  /**
   * ID of the trigger that the menu is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open menu.
   */
  defaultTriggerId?: string | null | undefined;
  /**
   * A handle to associate the menu with a trigger.
   * If specified, allows external triggers to control the menu's open state.
   */
  handle?: MenuHandle<Payload> | undefined;
  /**
   * The content of the menu.
   * This can be a regular node or a render function that receives the `payload` of the active trigger.
   */
  children?: JSX.Element | PayloadChildRenderFunction<Payload>;
}

export interface MenuRootActions {
  unmount: () => void;
  close: () => void;
}

export type MenuRootChangeEventReason =
  | typeof REASONS.triggerHover
  | typeof REASONS.triggerFocus
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.focusOut
  | typeof REASONS.listNavigation
  | typeof REASONS.escapeKey
  | typeof REASONS.itemPress
  | typeof REASONS.closePress
  | typeof REASONS.siblingOpen
  | typeof REASONS.cancelOpen
  | typeof REASONS.imperativeAction
  | typeof REASONS.none;

export type MenuRootChangeEventDetails = BaseUIChangeEventDetails<MenuRoot.ChangeEventReason> & {
  preventUnmountOnClose(): void;
};

export type MenuRootOrientation = 'horizontal' | 'vertical';

export type MenuParent =
  | {
      type: 'menu';
      store: MenuStore<unknown>;
    }
  | {
      type: 'menubar';
      context: MenubarContext;
    }
  | {
      type: 'context-menu';
      context: ContextMenuRootContext;
    }
  | {
      type: 'nested-context-menu';
      context: ContextMenuRootContext;
      menuContext: MenuRootContext;
    }
  | {
      type: undefined;
    };

export namespace MenuRoot {
  export type State = MenuRootState;
  export type Props<Payload = unknown> = MenuRootProps<Payload>;
  export type Actions = MenuRootActions;
  export type ChangeEventReason = MenuRootChangeEventReason;
  export type ChangeEventDetails = MenuRootChangeEventDetails;
  export type Orientation = MenuRootOrientation;
}
