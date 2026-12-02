/* eslint-disable react/jsx-fragments */
import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  onCleanup,
  untrack,
  Show,
} from 'solid-js';
import type { JSX } from '@solidjs/web';
import { EMPTY_ARRAY, EMPTY_OBJECT } from '../../base-utils/empty';
import { PopupTreeContext } from '../../utils/popups/tree/PopupTree';
import { useDismiss } from '../../utils/popups/interactions/useDismiss';
import { useListNavigation } from '../../utils/popups/interactions/useListNavigation';
import { useTypeahead } from '../../utils/popups/interactions/useTypeahead';
import { MenuRootContext, useMenuRootContext } from './MenuRootContext';
import type { MenubarContext } from '../../menubar/MenubarContext';
import { useMenubarContext } from '../../menubar/MenubarContext';
import { TYPEAHEAD_RESET_MS } from '../../internals/constants';
import { useDirection } from '../../internals/direction-context/DirectionContext';
import { useOpenInteractionType } from '../../utils/popups/interactions/useOpenInteractionType';
import { createGenericEventDetails } from '../../internals/createBaseUIEventDetails';
import type {
  BaseUIChangeEventDetails,
  BaseUIHighlightEventDetails,
} from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { getHighlightReason } from '../../utils/getHighlightReason';
import type { ContextMenuRootContext } from '../../context-menu/root/ContextMenuRootContext';
import { useContextMenuRootContext } from '../../context-menu/root/ContextMenuRootContext';
import { mergeProps } from '../../merge-props';
import { useAnimationsFinished } from '../../internals/useAnimationsFinished';
import { MenuStore } from '../store/MenuStore';
import {
  MenuFilterProviderContext,
  useMenuFilterProviderContext,
} from '../filter-provider/MenuFilterProviderContext';
import type { MenuHandle } from '../store/MenuHandle';
import type { PayloadChildRenderFunction } from '../../utils/popups/popupRoot';
import { usePopupRootWithPopupId, PopupHandleAttachment } from '../../utils/popups/popupRoot';
import {
  FOCUSABLE_POPUP_PROPS,
  usePopupInteractionProps,
} from '../../utils/popups/popupStoreUtils';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { useTimeout } from '../../solid-utils/timers';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import type { RefObject } from '../../solid-utils/refs';
import type { HTMLProps } from '../../internals/types';

/**
 * @internal
 */
export function MenuRootInternal<Payload = unknown>(
  props: MenuRootInternalProps<Payload>,
): JSX.Element {
  const loopFocus = () => props.loopFocus ?? true;
  const orientation = () => props.orientation ?? 'vertical';
  const highlightItemOnHover = () => props.highlightItemOnHover ?? true;
  const disabledProp = () => props.disabled ?? false;
  // Internal, static props: read once during setup.
  const isSubmenu = untrack(() => props.isSubmenu ?? false);
  const virtualFocus = untrack(() => props.virtualFocus ?? false);
  const allowEscapeProp = () => props.allowEscape ?? true;
  const resetOnPointerLeave = () => props.resetOnPointerLeave ?? true;

  const contextMenuContext = useContextMenuRootContext(true);
  const parentMenuRootContext = useMenuRootContext(true);
  const menubarContext = useMenubarContext(true);

  const enclosingMenuStore = parentMenuRootContext?.store;
  const parentVirtualFocus = parentMenuRootContext?.virtualFocus ?? false;

  // Contexts are resolved once per component lifetime in Solid, so this is a
  // plain computation rather than a memo.
  const parentFromContext: MenuParent = (() => {
    if (isSubmenu && enclosingMenuStore) {
      return {
        type: 'menu' as const,
        store: enclosingMenuStore,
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
    if (contextMenuContext && !enclosingMenuStore) {
      return {
        type: 'context-menu' as const,
        context: contextMenuContext,
      };
    }

    return {
      type: undefined,
    };
  })();

  const rootId = useBaseUiId();
  const generatedPopupId = useBaseUiId();

  const [renderedPopupId, setRenderedPopupId] = createSignal<string | undefined>(undefined, {
    ownedWrite: true,
  });

  // A registered `''` means the popup rendered with an explicitly empty id, so nothing may point
  // at the generated fallback.
  const defaultPopupId = () => (renderedPopupId() ?? generatedPopupId()) || undefined;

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

  const { store, open, payload, transitionStatus } = usePopupRootWithPopupId(
    props,
    (initialState, initialPopupId) => {
      const menuStore = new MenuStore<Payload>(
        untrack(() => ({
          ...initialState,
          parent: parentFromContext,
          disabled: disabledProp(),
          highlightItemOnHover: highlightItemOnHover(),
          modal: parentFromContext.type === undefined ? props.modal : undefined,
          rootId: rootId(),
          instantType: seededInstantType,
        })),
        initialPopupId,
      );
      // A stable ref object, so descendants can read it from the first pass.
      menuStore.context.virtualFocusRef = untrack(() => props.virtualFocusRef);
      return menuStore;
    },
    defaultPopupId,
    { animateInitialOpen, ownsTreeNode: true },
  );

  const floatingTreeRoot = store.useState('popupTree');

  const activeTriggerElement = store.useState('activeTriggerElement');
  const positionerElement = store.useState('positionerElement');
  const hoverEnabled = store.useState('hoverEnabled');
  const disabled = store.useState('disabled');
  const parent = store.useState('parent');
  const activeIndex = store.useState('activeIndex');
  const keyboardOpen = store.useState('keyboardOpen');

  const allowOutsidePressDismissalRef = {
    current: parentFromContext.type !== 'context-menu',
  };
  const allowOutsidePressDismissalTimeout = useTimeout();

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

  const popupNodeId = store.useState('popupNodeId');

  createRenderEffect(
    () => popupNodeId(),
    (nodeId) => {
      if (!nodeId) {
        return undefined;
      }

      return store.registerTreeNode(nodeId);
    },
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

  // In the React version this is a layout effect; context values are available synchronously
  // during setup in Solid, so the store is seeded before children render.
  untrack(() => {
    if (contextMenuContext && !parentMenuRootContext) {
      // This is a context menu root.
      // It doesn't support detached triggers yet, so we have to sync the parent context manually.
      store.set('parent', {
        type: 'context-menu',
        context: contextMenuContext,
      });
    }
  });

  createEffect(
    () => ({ open: open(), parentType: parent().type }),
    (current) => {
      if (!current.open) {
        store.context.lastOpenChangeEvent = undefined;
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

  void onCleanup(() => {
    store.context.allowTouchToCloseTimeout.clear();
  });

  createRenderEffect(
    () => ({ open: open(), hoverEnabled: hoverEnabled() }),
    (current) => {
      if (!current.open && !current.hoverEnabled) {
        store.set('hoverEnabled', true);
      }
    },
  );

  // Registered during setup: the parent context is settled before this component runs.
  untrack(() => {
    const unsubscribeFromParentMenu = store.subscribeToParentMenu();
    if (unsubscribeFromParentMenu) {
      void onCleanup(unsubscribeFromParentMenu);
    }
  });

  // Repeated open requests are compared against what this Root last committed. Store writes are
  // synchronous in the Solid port, so the store itself holds the committed state.
  const getCommittedOpenState = () => ({
    open: store.select('open'),
    activeTriggerElement: store.select('activeTriggerElement'),
    openChangeReason: store.select('lastOpenChangeReason'),
  });

  // Open changes are run only while this Root is mounted. A request made after it unmounts is
  // dropped. Registered during setup so requests made while this root's subtree mounts (e.g.
  // `handle.open()` from a child's first effect) are received instead of being silently dropped.
  untrack(() => {
    store.context.getCommittedOpenState = getCommittedOpenState;
  });
  void onCleanup(() => {
    store.context.getCommittedOpenState = undefined;
  });

  let ctx: ContextMenuRootContext | undefined;
  // Read from the synchronous state, not the `parent` memo: setup has already written the store,
  // and reading a memo with a pending write re-derives the computation that read it, which here
  // is the component itself (PORTING.md rule 52).
  const setupParent = store.state.parent;
  if (setupParent.type === 'context-menu') {
    ctx = setupParent.context;
  }

  if (ctx) {
    const contextMenuCtx = ctx;
    createRenderEffect(positionerElement, (element) => {
      contextMenuCtx.positionerRef.current = element;
    });
    contextMenuCtx.actionsRef.current = { setOpen: store.setOpen };
    void onCleanup(() => {
      contextMenuCtx.actionsRef.current = null;
      contextMenuCtx.positionerRef.current = null;
    });
  }

  const dismiss = useDismiss(store, {
    get enabled() {
      return !disabled();
    },
    get bubbles() {
      return { escapeKey: (props.closeParentOnEsc ?? false) && parent().type === 'menu' };
    },
    outsidePress() {
      if (
        store.select('parent').type !== 'context-menu' ||
        store.context.lastOpenChangeEvent?.type === 'contextmenu'
      ) {
        return true;
      }

      return allowOutsidePressDismissalRef.current;
    },
  });

  const direction = useDirection();

  const listNavigation = useListNavigation(store, {
    get enabled() {
      return !disabled();
    },
    listRef: store.context.itemDomElements,
    get activeIndex() {
      return activeIndex();
    },
    virtual: virtualFocus,
    get nested() {
      return parent().type === 'menubar' || (!virtualFocus && parent().type !== undefined);
    },
    get parentOrientation() {
      const currentParent = parent();
      return currentParent.type === 'menubar' ? currentParent.context.orientation : undefined;
    },
    get loopFocus() {
      return loopFocus();
    },
    // Filtered menus keep DOM focus on the input, while keyboard and virtual opens initially
    // highlight an item as ordinary menus do. The input stays in the arrow-key loop unless the
    // filter highlights automatically.
    get focusItemOnOpen() {
      return virtualFocus ? keyboardOpen() : undefined;
    },
    get allowEscape() {
      return virtualFocus && loopFocus() && allowEscapeProp();
    },
    get orientation() {
      return orientation();
    },
    // A virtual-focus list can navigate on either axis, but its trigger always opens on the
    // vertical one.
    get triggerOrientation() {
      return virtualFocus ? 'vertical' : orientation();
    },
    get rtl() {
      return direction() === 'rtl';
    },
    disabledIndices: EMPTY_ARRAY as ReadonlyArray<number>,
    onNavigate(nextActiveIndex, event) {
      store.setActiveIndex(nextActiveIndex, getHighlightReason(event), event);
    },
    // A virtual-focus submenu's keyboard opening is orchestrated by its navigation wrapper based
    // on both menus' orientations; the generic arrow-key opening would also react to the parent's
    // forwarded cross-axis keys while closed.
    get openOnArrowKeyDown() {
      return parent().type !== 'context-menu' && !(virtualFocus && isSubmenu);
    },
    // A root context menu's focus manager is modal, so its guard swallows Tab when no item is
    // tabbable. Close it here instead, as a regular menu closes when Tab moves focus out.
    get closeOnTab() {
      return parent().type === 'context-menu';
    },
    nestedReturnFocusRef: parentMenuStore?.context.virtualFocusRef,
    get focusItemOnHover() {
      return highlightItemOnHover();
    },
    get resetOnPointerLeave() {
      return resetOnPointerLeave();
    },
  });

  const onTyping = (nextTyping: boolean) => {
    store.context.typingRef.current = nextTyping;
  };

  const typeahead = useTypeahead(store, {
    // Under virtual focus the input owns typing, so typeahead would race the filter query.
    get enabled() {
      return !disabled() && !virtualFocus;
    },
    listRef: store.context.itemLabels,
    elementsRef: store.context.itemDomElements,
    get activeIndex() {
      return activeIndex();
    },
    resetMs: TYPEAHEAD_RESET_MS,
    onMatch: (index, event) => {
      if (store.select('open') && index !== store.select('activeIndex')) {
        store.setActiveIndex(index, REASONS.keyboard, event);
      }
    },
    onTyping,
  });

  const lastHighlightIndexRef = { current: -1 };

  // Runs when `activeIndex` commits and again when the item registry settles, since an index
  // can come to point at a different element while its value stays the same.
  const syncHighlightedItem = () => {
    const index = store.state.activeIndex;
    const item =
      index === null ? undefined : (store.context.itemDomElements.current[index] ?? undefined);
    // An item removed in this commit stays registered until the list flushes, which calls back
    // here with the settled registry.
    if (item?.isConnected === false) {
      return;
    }

    const itemIndex = item === undefined ? -1 : index!;
    if (lastHighlightIndexRef.current === itemIndex && store.context.reportedItem === item) {
      return;
    }

    lastHighlightIndexRef.current = itemIndex;
    store.context.reportedItem = item;
    // Only virtual focus renders from the highlighted element. Publishing it in every menu would
    // notify each item's subscription on every highlight change.
    if (virtualFocus) {
      store.set('highlightedItem', item);
    }
    // The tag left by the write that produced this committed value.
    const { highlightReason, highlightEvent } = store.context;
    store.context.highlightReason = REASONS.none;
    store.context.highlightEvent = undefined;
    const onItemHighlighted = untrack(() => props.onItemHighlighted);
    if (!onItemHighlighted) {
      return;
    }
    onItemHighlighted(
      item,
      createGenericEventDetails(highlightReason, highlightEvent, {
        label:
          item === undefined
            ? undefined
            : (store.context.itemLabels.current[itemIndex] ?? undefined),
      }) as MenuRoot.HighlightEventDetails,
    );
  };

  createRenderEffect(
    () => activeIndex(),
    () => {
      syncHighlightedItem();
    },
  );

  // Under virtual focus an element inside the popup holds real focus, so it takes the
  // navigation's reference props (`aria-activedescendant` and the key handling) and the trigger
  // keeps only the props that open the menu.
  const openTriggerProps = createMemo((): HTMLProps => {
    if (!virtualFocus) {
      return listNavigation.reference ?? EMPTY_OBJECT;
    }
    if (!listNavigation.trigger) {
      return EMPTY_OBJECT;
    }
    // Focusing the trigger while the menu is open must not seed the virtual highlight. This can
    // happen before a pointer press closes the menu in Safari.
    const { onFocus, ...rest } = listNavigation.trigger;
    return rest;
  });

  store.useSyncedValue('inputProps', () =>
    virtualFocus ? ((listNavigation.reference ?? EMPTY_OBJECT) as HTMLProps) : EMPTY_OBJECT,
  );

  const activeTriggerProps = createMemo(() => {
    const mergedProps = mergeProps(
      typeahead.reference,
      openTriggerProps(),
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
    get orientation() {
      return orientation();
    },
    get loopFocus() {
      return loopFocus();
    },
    get allowEscape() {
      return allowEscapeProp();
    },
    generatedPopupId,
    setRenderedPopupId,
    virtualFocus,
    parentVirtualFocus,
    syncHighlightedItem,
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
  // `MenuRootContext`), then cached: the tree-keyed `Show` below makes the provider's
  // children getter re-runnable from the surrounding insertion scope, and a non-cached
  // `IsolateChildren`/`resolveChildren()` pair would be re-created (not just re-read) on each
  // such re-resolution, looping popup mounts. The tree-keyed `Show` resets the cache when
  // the popup tree changes: the previous subtree is disposed with its branch, so the new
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
    // Provide the popup tree to nested menus. A detached trigger forwards its own tree (e.g. the
    // menubar's) into the store at open; React re-reads the store value on every render, so the
    // Solid port re-creates the tree-scoped subtree when the tree changes. Everything inside then
    // re-captures the current tree at setup, keeping the tree the popup's focus manager walks
    // identical to the one nested submenus register in.
    return (
      <>
        {handleAttachment}
        <Show keyed when={floatingTreeRoot()}>
          {(tree) => {
            // A new branch disposed the previous subtree; force a fresh creation bound to the
            // new tree.
            innerCreated = false;
            return <PopupTreeContext value={tree}>{renderContent()}</PopupTreeContext>;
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

/**
 * Groups all parts of the menu.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuRoot<Payload = unknown>(props: MenuRoot.Props<Payload>): JSX.Element {
  const filterProvider = useMenuFilterProviderContext();

  if (filterProvider === undefined) {
    return <MenuRootInternal {...props} />;
  }

  const FilterRoot = filterProvider.Root;

  return (
    // The root consumes its provider so a plain submenu inside doesn't inherit it.
    <MenuFilterProviderContext value={null}>
      <FilterRoot {...filterProvider.options} {...props} />
    </MenuFilterProviderContext>
  );
}

export interface MenuRootState {}

interface MenuRootInternalProps<Payload = unknown> extends MenuRoot.Props<Payload> {
  /**
   * Marks this root as a submenu of the enclosing menu.
   */
  isSubmenu?: boolean | undefined;
  /**
   * Keeps real focus on an element inside the popup and navigates the list with
   * `aria-activedescendant`.
   */
  virtualFocus?: boolean | undefined;
  /**
   * The element that retains real focus while virtual list navigation is active.
   */
  virtualFocusRef?: RefObject<HTMLElement> | undefined;
  /**
   * Whether virtual focus can leave the list during arrow navigation.
   */
  allowEscape?: boolean | undefined;
  /**
   * Whether pointer leave should clear the active item.
   */
  resetOnPointerLeave?: boolean | undefined;
}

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
   * Callback fired when an item is highlighted or unhighlighted.
   * Receives the highlighted item element (or `undefined` if no item is highlighted) and details
   * containing the reason for the change, the event, and the item's text label.
   * The `reason` can be:
   * - `'keyboard'`: the highlight changed due to keyboard navigation.
   * - `'pointer'`: the highlight changed due to pointer hovering. The event may be a `MouseEvent`
   *   rather than a `PointerEvent`.
   * - `'none'`: the highlight changed for another reason, such as automatic highlighting while
   *   filtering, the item list changing, or the popup opening or closing.
   */
  onItemHighlighted?:
    | ((
        highlightedItem: HTMLElement | undefined,
        eventDetails: MenuRoot.HighlightEventDetails,
      ) => void)
    | undefined;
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
   * - `unmount`: Ends the closing phase of the menu after an externally controlled closing animation finishes.
   *   Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the menu completes closing on its own.
   *   Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the menu imperatively when called.
   */
  actionsRef?: RefObject<MenuRoot.Actions> | undefined;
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
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void;
};

export type MenuRootHighlightEventReason =
  typeof REASONS.keyboard | typeof REASONS.pointer | typeof REASONS.none;

export type MenuRootHighlightEventDetails = BaseUIHighlightEventDetails<
  MenuRoot.HighlightEventReason,
  {
    /**
     * The highlighted item's `label` prop, or its text content when the prop is not set.
     */
    label: string | undefined;
  }
>;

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
  export type HighlightEventReason = MenuRootHighlightEventReason;
  export type HighlightEventDetails = MenuRootHighlightEventDetails;
  export type Orientation = MenuRootOrientation;
}
