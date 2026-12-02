import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  omit,
  untrack,
  Show,
} from 'solid-js';
import type { JSX } from '@solidjs/web';
import { ownerDocument } from '../../base-utils/owner';
import { EMPTY_OBJECT } from '../../base-utils/empty';
import { contains, getTarget } from '../../base-utils/shadowDom';
import { safePolygon } from '../../utils/popups/interactions/safePolygon';
import { useClick } from '../../utils/popups/interactions/useClick';
import { usePopupTree, usePopupParentNodeId } from '../../utils/popups/tree/PopupTree';
import { useFocus } from '../../utils/popups/interactions/useFocus';
import { useHoverTriggerInteraction } from '../../utils/popups/interactions/useHoverTriggerInteraction';
import { useMenuRootContext } from '../root/MenuRootContext';
import { pressableTriggerOpenStateMapping } from '../../utils/popups/popupStateMapping';
import { useRenderElement } from '../../internals/useRenderElement';
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types';
import { useButton } from '../../internals/use-button/useButton';
import { isMouseWithinBounds } from '../../utils/getPseudoElementBounds';
import { CompositeItem } from '../../internals/composite/item/CompositeItem';
import { useCompositeRootContext } from '../../internals/composite/root/CompositeRootContext';
import { findRootOwnerId } from '../utils/findRootOwnerId';
import { usePopupHandleStore } from '../../utils/popups/usePopupHandleStore';
import { useTriggerDataForwarding } from '../../utils/popups/popupStoreUtils';
import { useTriggerFocusGuards } from '../../utils/popups/useTriggerFocusGuards';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { REASONS } from '../../internals/reasons';
import { useMixedToggleClickHandler } from './useMixedToggleClickHandler';
import { MenuHandle } from '../store/MenuHandle';
import type { MenuHandleStore } from '../store/MenuStore';
import { useMenubarContext } from '../../menubar/MenubarContext';
import type { MenuParent } from '../root/MenuRoot';
import { PATIENT_CLICK_THRESHOLD } from '../../internals/constants';
import { FocusGuard } from '../../utils/popups/focus/FocusGuard';
import { mergeProps } from '../../merge-props';
import { getMenuTreeEvents } from '../utils/menuTreeEvents';
import { createRef } from '../../solid-utils/refs';
import { useTimeout } from '../../solid-utils/timers';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import { createTextAnchor } from '../../solid-utils/textAnchor';

/**
 * A button that opens the menu.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuTrigger<Payload = unknown>(
  componentProps: MenuTrigger.Props<Payload>,
): JSX.Element {
  const rootContext = useMenuRootContext(true);
  const handleStore = usePopupHandleStore<MenuHandleStore<Payload>>(() => componentProps.handle);

  if (untrack(() => componentProps.handle) === undefined && rootContext === undefined) {
    throw new Error(
      'Base UI: <Menu.Trigger> must be either used within a <Menu.Root> component or provided with a handle.',
    );
  }

  // The store the trigger reads from: the handle's currently exposed store, or the root context.
  // Solid components run once, so when the handle's store pointer changes (a root attaches or
  // detaches), the store-bound trigger scope below is re-created (the rendered element included).
  const store = createMemo(() => {
    const resolved =
      handleStore() ?? (rootContext?.store as unknown as MenuHandleStore<Payload> | undefined);
    if (!resolved) {
      throw new Error(
        'Base UI: <Menu.Trigger> must be either used within a <Menu.Root> component or provided with a handle.',
      );
    }
    return resolved;
  });

  return (
    <Show keyed when={store()}>
      {(currentStore) => MenuTriggerImpl(componentProps, currentStore)}
    </Show>
  );
}

function MenuTriggerImpl<Payload>(
  componentProps: MenuTrigger.Props<Payload>,
  store: MenuHandleStore<Payload>,
): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'ref',
    'disabled',
    'nativeButton',
    'id',
    'openOnHover',
    'delay',
    'closeDelay',
    'handle',
    'payload',
  );

  const closeDelay = () => componentProps.closeDelay ?? 0;

  const thisTriggerId = useBaseUiId(() => componentProps.id as string | undefined);
  const isTriggerActive = store.useState('isTriggerActive', thisTriggerId);
  const isOpenedByThisTrigger = store.useState('isOpenedByTrigger', thisTriggerId);
  const controlsId = store.useState('triggerControlsId', thisTriggerId);

  const triggerElementRef = createRef<HTMLElement>();

  const parent = useMenuParent();
  const compositeRootContext = useCompositeRootContext(true);
  const tree = usePopupTree();
  const parentNodeId = usePopupParentNodeId();

  const { registerTrigger, isMountedByThisTrigger } = useTriggerDataForwarding(
    thisTriggerId,
    triggerElementRef,
    store,
    {
      get payload() {
        return componentProps.payload as Payload | undefined;
      },
      get closeDelay() {
        return closeDelay();
      },
      parent,
      triggerTree: tree,
      get triggerParentNodeId() {
        return parentNodeId();
      },
      keyboardEventRelay: compositeRootContext?.relayKeyboardEvent,
    },
  );

  const isInMenubar = parent.type === 'menubar';

  const rootDisabled = store.useState('disabled');
  const disabled = () =>
    (componentProps.disabled ?? false) ||
    rootDisabled() ||
    (parent.type === 'menubar' && parent.context.disabled);

  const { getButtonProps, buttonRef } = useButton({
    get disabled() {
      return disabled();
    },
    get native() {
      return componentProps.nativeButton ?? true;
    },
  });

  createEffect(
    () => isOpenedByThisTrigger(),
    (openedByThisTrigger) => {
      if (!openedByThisTrigger && parent.type === undefined) {
        store.context.allowMouseUpTriggerRef.current = false;
      }
    },
  );

  const triggerRef = createRef<HTMLElement>();
  const allowMouseUpTriggerTimeout = useTimeout();

  const handleDocumentMouseUp = (mouseEvent: MouseEvent) => {
    if (!triggerRef.current) {
      return;
    }

    allowMouseUpTriggerTimeout.clear();
    store.context.allowMouseUpTriggerRef.current = false;

    const mouseUpTarget = getTarget(mouseEvent) as Element | null;

    if (
      contains(triggerRef.current, mouseUpTarget) ||
      contains(store.select('positionerElement'), mouseUpTarget) ||
      mouseUpTarget === triggerRef.current
    ) {
      return;
    }

    if (mouseUpTarget != null && findRootOwnerId(mouseUpTarget) === store.select('rootId')) {
      return;
    }

    if (isMouseWithinBounds(mouseEvent, triggerRef.current)) {
      return;
    }

    getMenuTreeEvents(store.select('popupTree')).emit('treeClose', {
      domEvent: mouseEvent,
      reason: REASONS.cancelOpen,
    });
  };

  createEffect(
    () => isOpenedByThisTrigger(),
    (openedByThisTrigger) => {
      if (openedByThisTrigger && store.select('lastOpenChangeReason') === REASONS.triggerHover) {
        const doc = ownerDocument(triggerRef.current);
        doc.addEventListener('mouseup', handleDocumentMouseUp, { once: true });

        return () => {
          doc.removeEventListener('mouseup', handleDocumentMouseUp);
        };
      }

      return undefined;
    },
  );

  const parentMenubarHasSubmenuOpen = () =>
    parent.type === 'menubar' && parent.context.hasSubmenuOpen;
  const openOnHover = () => componentProps.openOnHover ?? parentMenubarHasSubmenuOpen();

  const hoverProps = useHoverTriggerInteraction(store, {
    get enabled() {
      return (
        openOnHover() &&
        !disabled() &&
        (!isInMenubar || (parentMenubarHasSubmenuOpen() && !isMountedByThisTrigger()))
      );
    },
    handleClose: safePolygon({ blockPointerEvents: !isInMenubar }),
    mouseOnly: true,
    move: false,
    restMs: parent.type === undefined ? () => componentProps.delay ?? 100 : undefined,
    delay: () => ({ close: closeDelay() }),
    triggerElementRef,
    get isActiveTrigger() {
      return isTriggerActive();
    },
  });

  // Whether to ignore clicks to open the menu.
  // `lastOpenChangeReason` doesn't need to be reactive here, as we need to run this
  // only when `isOpenedByThisTrigger` changes.
  const stickIfOpen = useStickIfOpen(isOpenedByThisTrigger, () =>
    store.select('lastOpenChangeReason'),
  );

  const click = useClick(store, {
    get enabled() {
      return !disabled();
    },
    get event() {
      return isOpenedByThisTrigger() && isInMenubar ? ('click' as const) : ('mousedown' as const);
    },
    toggle: true,
    ignoreMouse: false,
    get stickIfOpen() {
      return parent.type === undefined ? stickIfOpen() : false;
    },
  });

  const focus = useFocus(store, {
    get enabled() {
      return !disabled() && parentMenubarHasSubmenuOpen();
    },
  });

  const mixedToggleHandlers = useMixedToggleClickHandler({
    get open() {
      return isOpenedByThisTrigger();
    },
    enabled: isInMenubar,
    mouseDownAction: 'open',
  });

  const localInteractionProps = createMemo(() => mergeProps(focus.reference, click.reference));

  const rootTriggerProps = store.useState('triggerProps', isMountedByThisTrigger);
  // A filterable menu keeps real focus inside its popup and publishes what its trigger needs.
  const filterTriggerProps = store.useState('filterTriggerProps');

  const { handlePreFocusGuardFocus, handleFocusTargetFocus } = useTriggerFocusGuards(
    store,
    triggerElementRef,
  );

  const state: MenuTriggerState = {
    get disabled() {
      return disabled();
    },
    get open() {
      return isOpenedByThisTrigger();
    },
  };

  const refs = [triggerRef, buttonRef, registerTrigger, triggerElementRef];
  const propsList = [
    (merged: Record<string, any>) => mergeProps(merged, localInteractionProps()),
    hoverProps ?? EMPTY_OBJECT,
    (merged: Record<string, any>) => mergeProps(merged, rootTriggerProps()),
    {
      'aria-haspopup': 'menu' as const,
      get 'aria-controls'() {
        return controlsId();
      },
      get id() {
        return thisTriggerId();
      },
      onMouseDown: (event: MouseEvent) => {
        if (store.select('open')) {
          return;
        }

        // mousedown -> mouseup on menu item should not trigger it within 200ms.
        allowMouseUpTriggerTimeout.start(200, () => {
          store.context.allowMouseUpTriggerRef.current = true;
        });

        const doc = ownerDocument(event.currentTarget as Element);
        doc.addEventListener('mouseup', handleDocumentMouseUp, { once: true });
      },
    },
    (merged: Record<string, any>) => mergeProps(merged, filterTriggerProps()),
    isInMenubar ? { role: 'menuitem' as const } : {},
    mixedToggleHandlers,
    elementProps,
    getButtonProps,
  ];

  if (isInMenubar) {
    return (
      <CompositeItem<unknown, MenuTriggerState>
        tag="button"
        render={componentProps.render}
        class={componentProps.class}
        className={componentProps.className}
        style={componentProps.style}
        state={state}
        refs={refs}
        props={propsList}
        stateAttributesMapping={pressableTriggerOpenStateMapping}
      />
    );
  }

  const element = useRenderElement('button', componentProps, {
    stateAttributesMapping: pressableTriggerOpenStateMapping,
    state,
    ref: refs,
    props: propsList,
  });

  // The focus guards toggle with the open state while the trigger element itself stays mounted;
  // `IsolateChildren` keeps the sibling re-resolutions from re-creating the trigger element.
  // Both guards toggle in the same update, and Solid's array reconciliation replaces (detaches and
  // re-inserts) a lone node between two changed nodes, so a focused trigger would lose focus
  // (PORTING.md rule 45). Identity-stable empty text nodes around the trigger keep it in place.
  const triggerStartAnchor = createTextAnchor();
  const triggerEndAnchor = createTextAnchor();

  return (
    <IsolateChildren>
      <Show when={isOpenedByThisTrigger()}>
        <FocusGuard
          ref={(el: HTMLSpanElement | null) => {
            store.context.beforeTriggerFocusGuardRef.current = el;
          }}
          onFocus={handlePreFocusGuardFocus}
        />
      </Show>
      {triggerStartAnchor}
      {element}
      {triggerEndAnchor}
      <Show when={isOpenedByThisTrigger()}>
        <FocusGuard
          ref={(el: HTMLSpanElement | null) => {
            store.context.triggerFocusTargetRef.current = el;
          }}
          onFocus={handleFocusTargetFocus}
        />
      </Show>
    </IsolateChildren>
  );
}

export interface MenuTriggerProps<Payload = unknown>
  extends NativeButtonProps, BaseUIComponentProps<'button', MenuTriggerState> {
  children?: JSX.Element;
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * A handle to associate the trigger with a menu.
   */
  handle?: MenuHandle<Payload> | undefined;
  /**
   * A payload to pass to the menu when it is opened.
   */
  payload?: Payload | undefined;
  /**
   * How long to wait before the menu may be opened on hover. Specified in milliseconds.
   *
   * Requires the `openOnHover` prop.
   * @default 100
   */
  delay?: number | undefined;
  /**
   * How long to wait before closing the menu that was opened on hover.
   * Specified in milliseconds.
   *
   * Requires the `openOnHover` prop.
   * @default 0
   */
  closeDelay?: number | undefined;
  /**
   * Whether the menu should also open when the trigger is hovered.
   */
  openOnHover?: boolean | undefined;
}

export interface MenuTriggerState {
  /**
   * Whether the menu is currently open and was opened by this trigger.
   */
  open: boolean;
  /**
   * Whether the trigger is disabled.
   */
  disabled: boolean;
}

export namespace MenuTrigger {
  export type Props<Payload = unknown> = MenuTriggerProps<Payload>;
  export type State = MenuTriggerState;
}

/**
 * Determines whether to ignore clicks after a hover-open.
 */
function useStickIfOpen(open: () => boolean, openReason: () => string | null) {
  const stickIfOpenTimeout = useTimeout();
  const [stickIfOpen, setStickIfOpen] = createSignal(false, { ownedWrite: true });

  createRenderEffect(
    () => open(),
    (currentOpen) => {
      if (currentOpen && untrack(openReason) === REASONS.triggerHover) {
        // Only allow "patient" clicks to close the menu if it's open.
        // If they clicked within 500ms of the menu opening, keep it open.
        setStickIfOpen(true);
        stickIfOpenTimeout.start(PATIENT_CLICK_THRESHOLD, () => {
          setStickIfOpen(false);
        });
      } else if (!currentOpen) {
        stickIfOpenTimeout.clear();
        setStickIfOpen(false);
      }
    },
  );

  return stickIfOpen;
}

function useMenuParent(): MenuParent {
  const menubarContext = useMenubarContext(true);

  if (menubarContext) {
    return {
      type: 'menubar',
      context: menubarContext,
    };
  }

  return {
    type: undefined,
  };
}
