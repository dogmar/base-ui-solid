import { createEffect, createRenderEffect, createSignal, omit, onCleanup, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { isHTMLElement } from '@floating-ui/utils/dom';
import { ownerDocument } from '../../base-utils/owner';
import { activeElement, contains } from '../../base-utils/shadowDom';
import {
  PopupTreeNode,
  PopupTree,
  usePopupNodeId,
  usePopupParentNodeId,
} from '../../utils/popups/tree/PopupTree';
import type { FloatingRootStore } from '../../utils/popups/floating-root/FloatingRootStore';
import { useRenderElement } from '../../internals/useRenderElement';
import {
  NavigationMenuRootContext,
  NavigationMenuTreeContext,
  useNavigationMenuRootContext,
} from './NavigationMenuRootContext';
import type { NavigationMenuPopupAutoSizeResetState } from './NavigationMenuRootContext';
import type { BaseUIComponentProps } from '../../internals/types';
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete';
import { useUnmountAfterClose } from '../../internals/useUnmountAfterClose';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { useControlled } from '../../solid-utils/useControlled';
import { applyRef, createRef, type RefObject } from '../../solid-utils/refs';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import * as NavigationMenuPositionerCssVars from '../positioner/NavigationMenuPositionerCssVars';
import { setSharedFixedSize } from '../utils/setSharedFixedSize';

const blockedReturnFocusReasons = new Set<string>([
  REASONS.triggerHover,
  REASONS.outsidePress,
  REASONS.focusOut,
]);

function getPositionerFixedSize(positionerElement: HTMLElement) {
  // Read the last fixed positioner size rather than measuring the popup now:
  // during a controlled close, the popup can already be in its exit render and
  // report 0 before the closing transition gets a stable size to animate from.
  const width =
    parseFloat(
      positionerElement.style.getPropertyValue(NavigationMenuPositionerCssVars.positionerWidth),
    ) || 0;
  const height =
    parseFloat(
      positionerElement.style.getPropertyValue(NavigationMenuPositionerCssVars.positionerHeight),
    ) || 0;

  if (width <= 0 || height <= 0) {
    return null;
  }

  return { width, height };
}

/**
 * Groups all parts of the navigation menu.
 * Renders a `<nav>` element at the root, or `<div>` element when nested.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuRoot<Value = any>(
  componentProps: NavigationMenuRoot.Props<Value>,
): JSX.Element {
  const delay = () => componentProps.delay ?? 50;
  const closeDelay = () => componentProps.closeDelay ?? 50;
  const orientation = () => componentProps.orientation ?? 'horizontal';

  const nested = untrack(usePopupParentNodeId()) != null;
  const parentRootContext = useNavigationMenuRootContext(true);

  const [value, setValueUnwrapped] = useControlled<NavigationMenuRoot.Value<Value>>({
    controlled: () => componentProps.value,
    default: untrack(() => componentProps.defaultValue) ?? null,
    name: 'NavigationMenu',
    state: 'value',
  });

  // Derive open state from value being non-nullish
  const open = () => value() != null;

  let closeReason: NavigationMenuRoot.ChangeEventReason | undefined;
  const rootRef = createRef<HTMLDivElement>();

  const [positionerElement, setPositionerElement] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  });
  const [popupElement, setPopupElement] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  });
  const [viewportElement, setViewportElement] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  });
  const [viewportTargetElement, setViewportTargetElement] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  });
  const [activationDirection, setActivationDirection] = createSignal<
    'left' | 'right' | 'up' | 'down' | null
  >(null, { ownedWrite: true });
  const [floatingRootStore, setFloatingRootStore] = createSignal<FloatingRootStore | undefined>(
    undefined,
    { ownedWrite: true },
  );
  const [viewportInert, setViewportInert] = createSignal(false, { ownedWrite: true });

  const prevTriggerElementRef: { current: Element | null | undefined } = { current: null };
  const currentContentRef = createRef<HTMLDivElement>();
  const beforeInsideRef = createRef<HTMLSpanElement>();
  const afterInsideRef = createRef<HTMLSpanElement>();
  const beforeOutsideRef = createRef<HTMLSpanElement>();
  const afterOutsideRef = createRef<HTMLSpanElement>();
  // Shared across triggers so a newly active trigger can cancel a stale
  // popup auto-size reset scheduled by the previously active trigger.
  const popupAutoSizeResetRef: { current: NavigationMenuPopupAutoSizeResetState } = {
    current: {
      abortController: null,
      owner: null,
    },
  };

  const [preventUnmountOnClose, setPreventUnmountOnClose] = createSignal(false, {
    ownedWrite: true,
  });
  const {
    mounted,
    transitionStatus,
    preventUnmountingOnClose,
    forceUnmount: handleUnmount,
  } = useUnmountAfterClose({
    get open() {
      return open();
    },
    ref: {
      get current() {
        return popupElement();
      },
    },
    get preventUnmountOnClose() {
      return preventUnmountOnClose();
    },
    setPreventUnmountOnClose,
    onUnmount() {
      const doc = ownerDocument(rootRef.current);
      const activeEl = activeElement(doc);
      const currentPopupElement = untrack(popupElement);

      const isReturnFocusBlocked = closeReason ? blockedReturnFocusReasons.has(closeReason) : false;

      if (
        !isReturnFocusBlocked &&
        isHTMLElement(prevTriggerElementRef.current) &&
        (activeEl === ownerDocument(currentPopupElement).body ||
          contains(currentPopupElement, activeEl)) &&
        currentPopupElement
      ) {
        prevTriggerElementRef.current.focus({ preventScroll: true });
        prevTriggerElementRef.current = undefined;
      }

      componentProps.onOpenChangeComplete?.(false);
      setActivationDirection(null);
      setFloatingRootStore(undefined);

      currentContentRef.current = null;
      closeReason = undefined;
    },
  });

  // The viewport target may be the animated element instead of the popup.
  useOpenChangeComplete({
    get enabled() {
      return mounted() && !open() && !preventUnmountingOnClose();
    },
    get open() {
      return open();
    },
    ref: {
      get current() {
        return viewportTargetElement();
      },
    },
    onComplete() {
      if (!untrack(open)) {
        handleUnmount();
      }
    },
  });

  createRenderEffect(
    () => ({
      open: open(),
      positionerElement: positionerElement(),
      popupElement: popupElement(),
    }),
    (current) => {
      if (current.open) {
        return;
      }

      if (!current.positionerElement || !current.popupElement) {
        return;
      }

      const closeTransitionSize = getPositionerFixedSize(current.positionerElement);

      if (!closeTransitionSize) {
        return;
      }

      // No cleanup is needed for this fixed size: if the popup unmounts, the inline
      // styles are removed with it. If it stays mounted, reopening runs the trigger's
      // sizing logic which clears these vars via `clearFixedSizes`/`setAutoSizes`.
      setSharedFixedSize(
        current.popupElement,
        current.positionerElement,
        closeTransitionSize.width,
        closeTransitionSize.height,
      );
    },
  );

  createEffect(
    () => value(),
    () => {
      setViewportInert(false);
    },
  );

  const setValue = (
    nextValue: NavigationMenuRoot.Value<Value>,
    eventDetails: Omit<NavigationMenuRoot.ChangeEventDetails, 'preventUnmountOnClose'>,
  ) => {
    if (nextValue == null) {
      closeReason = eventDetails.reason;
    }

    const changeEventDetails = eventDetails as NavigationMenuRoot.ChangeEventDetails;
    // Navigation Menu only takes the request from `onValueChange` itself, not after an `await`.
    let unmountPrevented = false;
    changeEventDetails.preventUnmountOnClose = () => {
      unmountPrevented = true;
    };

    const currentValue = untrack(value);

    if (nextValue !== currentValue) {
      componentProps.onValueChange?.(nextValue, changeEventDetails);
    }

    if (eventDetails.isCanceled) {
      return;
    }

    if (nextValue == null) {
      // A redundant close (for example the trigger's blur after an imperative close) skips
      // `onValueChange`, so it can't opt out again and must not discard the recorded opt-out.
      if (currentValue != null) {
        setPreventUnmountOnClose(unmountPrevented);
      }
      setActivationDirection(null);
      setFloatingRootStore(undefined);
    }

    setValueUnwrapped(() => nextValue);

    if (
      nested &&
      nextValue == null &&
      eventDetails.reason === REASONS.linkPress &&
      parentRootContext
    ) {
      parentRootContext.setValue(null, eventDetails);
    }
  };

  const actions: NavigationMenuRoot.Actions = {
    unmount: handleUnmount,
    close: () => setValue(null, createChangeEventDetails(REASONS.imperativeAction)),
  };
  createRenderEffect(
    () => componentProps.actionsRef,
    (actionsRef) => {
      if (actionsRef) {
        applyRef(actionsRef, actions);
        return () => applyRef(actionsRef, null);
      }
      return undefined;
    },
  );
  void onCleanup(() => {
    const actionsRef = untrack(() => componentProps.actionsRef);
    if (actionsRef && actionsRef.current === actions) {
      applyRef(actionsRef, null);
    }
  });

  const contextValue: NavigationMenuRootContext<Value> = {
    open,
    value,
    setValue,
    mounted,
    transitionStatus,
    positionerElement,
    setPositionerElement,
    popupElement,
    setPopupElement,
    viewportElement,
    setViewportElement,
    viewportTargetElement,
    setViewportTargetElement,
    activationDirection: () => (open() ? activationDirection() : null),
    setActivationDirection,
    floatingRootStore,
    setFloatingRootStore,
    currentContentRef,
    nested,
    rootRef,
    beforeInsideRef,
    afterInsideRef,
    beforeOutsideRef,
    afterOutsideRef,
    prevTriggerElementRef,
    popupAutoSizeResetRef,
    delay,
    closeDelay,
    orientation,
    viewportInert,
    setViewportInert,
  };

  const jsx = () => (
    <NavigationMenuRootContext value={contextValue as NavigationMenuRootContext}>
      <TreeContext componentProps={componentProps as NavigationMenuRoot.Props<any>} />
    </NavigationMenuRootContext>
  );

  if (!nested) {
    // PopupTree provides context to nested menus
    return <PopupTree>{jsx()}</PopupTree>;
  }

  return jsx();
}

function TreeContext<Value>(props: {
  componentProps: NavigationMenuRoot.Props<Value>;
}): JSX.Element {
  const componentProps = untrack(() => props.componentProps);

  const elementProps = omit(
    componentProps,
    'className',
    'class',
    'render',
    'defaultValue',
    'value',
    'onValueChange',
    'actionsRef',
    'delay',
    'closeDelay',
    'orientation',
    'onOpenChangeComplete',
    'style',
    'ref',
  );

  const nodeIdAccessor = usePopupNodeId();
  // The generated id is stable for the component's lifetime.
  const nodeId = untrack(nodeIdAccessor);
  const { rootRef, nested, open } = useNavigationMenuRootContext();

  const state: NavigationMenuRootState = {
    get open() {
      return open();
    },
    nested,
  };

  // `useRenderElement` is invoked inside the JSX children position so the
  // user's children are created under the tree context providers.
  return (
    <NavigationMenuTreeContext value={nodeId}>
      <PopupTreeNode id={nodeId}>
        <IsolateChildren>
          {useRenderElement(nested ? 'div' : 'nav', componentProps, {
            state,
            ref: [componentProps.ref, rootRef],
            props: [elementProps],
          })}
        </IsolateChildren>
      </PopupTreeNode>
    </NavigationMenuTreeContext>
  );
}

export interface NavigationMenuRootState {
  /**
   * If `true`, the popup is open.
   */
  open: boolean;
  /**
   * Whether the navigation menu is nested.
   */
  nested: boolean;
}

export interface NavigationMenuRootProps<Value = any> extends BaseUIComponentProps<
  'nav',
  NavigationMenuRootState
> {
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the navigation menu popup after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onValueChange` first, otherwise the navigation menu popup completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the navigation menu imperatively when called.
   */
  actionsRef?: RefObject<NavigationMenuRoot.Actions> | undefined;
  /**
   * Event handler called after any animations complete when the navigation menu is closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined;
  /**
   * The controlled value of the navigation menu item that should be currently open.
   * When non-nullish, the menu will be open. When nullish, the menu will be closed.
   *
   * To render an uncontrolled navigation menu, use the `defaultValue` prop instead.
   * @default null
   */
  value?: Value | null | undefined;
  /**
   * The uncontrolled value of the item that should be initially selected.
   *
   * To render a controlled navigation menu, use the `value` prop instead.
   * @default null
   */
  defaultValue?: Value | null | undefined;
  /**
   * Callback fired when the value changes.
   */
  onValueChange?:
    | ((value: Value | null, eventDetails: NavigationMenuRoot.ChangeEventDetails) => void)
    | undefined;
  /**
   * How long to wait before opening the navigation popup. Specified in milliseconds.
   * @default 50
   */
  delay?: number | undefined;
  /**
   * How long to wait before closing the navigation popup. Specified in milliseconds.
   * @default 50
   */
  closeDelay?: number | undefined;
  /**
   * The orientation of the navigation menu.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined;
}

export interface NavigationMenuRootActions {
  unmount: () => void;
  close: () => void;
}

export type NavigationMenuRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.triggerHover
  | typeof REASONS.outsidePress
  | typeof REASONS.listNavigation
  | typeof REASONS.focusOut
  | typeof REASONS.escapeKey
  | typeof REASONS.linkPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.none;

export type NavigationMenuRootChangeEventDetails =
  BaseUIChangeEventDetails<NavigationMenuRoot.ChangeEventReason> & {
    /** Prevents the popup from unmounting until the `unmount` action is called. */
    preventUnmountOnClose: () => void;
  };

export namespace NavigationMenuRoot {
  export type State = NavigationMenuRootState;
  export type Props<TValue = any> = NavigationMenuRootProps<TValue>;
  export type Value<TValue = any> = TValue | null;
  export type Actions = NavigationMenuRootActions;
  export type ChangeEventReason = NavigationMenuRootChangeEventReason;
  export type ChangeEventDetails = NavigationMenuRootChangeEventDetails;
}
