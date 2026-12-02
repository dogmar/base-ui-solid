import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  flush,
  omit,
  Show,
  untrack,
} from 'solid-js';
import type { JSX } from '@solidjs/web';
import { addEventListener } from '../../base-utils/addEventListener';
import { ownerWindow } from '../../base-utils/owner';
import { EMPTY_OBJECT } from '../../base-utils/empty';
import {
  safePolygon,
  useClick,
  useFloatingRootContext,
  useFloatingTree,
  useHoverReferenceInteraction,
} from '../../floating-ui-react';
import {
  applySafePolygonPointerEventsMutation,
  clearSafePolygonPointerEventsMutation,
  useHoverInteractionSharedState,
} from '../../floating-ui-react/hooks/useHoverInteractionSharedState';
import {
  contains,
  getTabbableAfterElement,
  getNextTabbable,
  getPreviousTabbable,
  isOutsideEvent,
  stopEvent,
} from '../../floating-ui-react/utils';
import type { HandleCloseContextBase } from '../../floating-ui-react/hooks/useHoverShared';
import type { BaseUIComponentProps, NativeButtonProps, HTMLProps } from '../../internals/types';
import { useNavigationMenuItemContext } from '../item/NavigationMenuItemContext';
import {
  useNavigationMenuRootContext,
  useNavigationMenuTreeContext,
} from '../root/NavigationMenuRootContext';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { ownerVisuallyHidden, PATIENT_CLICK_THRESHOLD } from '../../internals/constants';
import { FocusGuard } from '../../utils/FocusGuard';
import { pressableTriggerOpenStateMapping } from '../../utils/popups/popupStateMapping';
import { TransitionStatusDataAttributes } from '../../internals/stateAttributesMapping';
import { isOutsideMenuEvent } from '../utils/isOutsideMenuEvent';
import { CompositeItem } from '../../internals/composite/item/CompositeItem';
import { useButton } from '../../internals/use-button';
import { useAnimationsFinished } from '../../internals/useAnimationsFinished';
import { getCssDimensions } from '../../utils/getCssDimensions';
import type { NavigationMenuRoot } from '../root/NavigationMenuRoot';
import { NAVIGATION_MENU_TRIGGER_IDENTIFIER } from '../utils/constants';
import { setSharedFixedSize } from '../utils/setSharedFixedSize';
import { useNavigationMenuDismissContext } from '../list/NavigationMenuDismissContext';
import * as NavigationMenuPopupCssVars from '../popup/NavigationMenuPopupCssVars';
import * as NavigationMenuPositionerCssVars from '../positioner/NavigationMenuPositionerCssVars';
import { mergeProps } from '../../merge-props';
import { useDirection } from '../../internals/direction-context/DirectionContext';
import { useTimeout, useAnimationFrame } from '../../solid-utils/timers';
import { applyRef, createRef } from '../../solid-utils/refs';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

const DEFAULT_SIZE = { width: 0, height: 0 };

/**
 * Opens the navigation menu popup when hovered or clicked, revealing the
 * associated content.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuTrigger(componentProps: NavigationMenuTrigger.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'nativeButton',
    'disabled',
    'ref',
  );

  const nativeButton = () => componentProps.nativeButton ?? true;
  const disabled = () => componentProps.disabled ?? false;

  const {
    value,
    setValue,
    mounted,
    open,
    positionerElement,
    setActivationDirection,
    setFloatingRootContext,
    popupElement,
    viewportElement,
    transitionStatus,
    rootRef,
    beforeOutsideRef,
    afterOutsideRef,
    afterInsideRef,
    beforeInsideRef,
    prevTriggerElementRef,
    popupAutoSizeResetRef,
    currentContentRef,
    delay,
    closeDelay,
    orientation,
    setViewportInert,
    nested,
  } = useNavigationMenuRootContext();
  const { value: itemValue } = useNavigationMenuItemContext();
  const nodeId = useNavigationMenuTreeContext();
  const tree = useFloatingTree();
  const dismissProps = useNavigationMenuDismissContext();
  const direction = useDirection();

  const stickIfOpenTimeout = useTimeout();
  const mutationFrame = useAnimationFrame();
  const resizeFrame = useAnimationFrame();
  const sizeFrame = useAnimationFrame();

  const [triggerElement, setTriggerElement] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  });
  const [stickIfOpen, setStickIfOpen] = createSignal(true, { ownedWrite: true });
  const [pointerType, setPointerType] = createSignal<'mouse' | 'touch' | 'pen' | ''>('', {
    ownedWrite: true,
  });

  const triggerElementRef = createRef<HTMLElement>();
  const prevSizeRef = { current: DEFAULT_SIZE };
  const skipAutoSizeSyncRef = { current: false };

  const isActiveItem = () => open() && value() === itemValue();

  // React reads `toggle: isActiveItem` as a render-captured value, so the
  // `useClick` handler that runs after the activation's `flushSync` still sees
  // the pre-event value. Solid getters read live state, so the value is
  // snapshotted at the start of each event dispatch (the trigger's own
  // handlers run before `useClick`'s) to preserve those semantics.
  let isActiveItemBeforeEvent = false;
  const interactionsEnabled = () => (positionerElement() != null || value() == null) && !disabled();
  const hoverFloatingElement = () => positionerElement() || viewportElement();
  const hoverInteractionsEnabled = () =>
    (hoverFloatingElement() != null || value() == null) && !disabled();

  const runOnceAnimationsFinish = useAnimationsFinished({
    get current() {
      return popupElement();
    },
  });

  const handleTriggerElement = (element: HTMLElement | null) => {
    triggerElementRef.current = element;
    setTriggerElement(element);
  };

  const cancelAutoSizeReset = (force = false) => {
    if (!force && popupAutoSizeResetRef.current.owner !== untrack(itemValue)) {
      return;
    }

    popupAutoSizeResetRef.current.abortController?.abort();
    popupAutoSizeResetRef.current.abortController = null;
    popupAutoSizeResetRef.current.owner = null;
  };

  createRenderEffect(
    () => isActiveItem(),
    (active) => {
      if (active) {
        return;
      }

      mutationFrame.cancel();
      sizeFrame.cancel();
      cancelAutoSizeReset();
    },
  );

  function setAutoSizes(element: HTMLElement) {
    element.style.setProperty(NavigationMenuPopupCssVars.popupWidth, 'auto');
    element.style.setProperty(NavigationMenuPopupCssVars.popupHeight, 'auto');
  }

  function clearFixedSizes(popup: HTMLElement, positioner: HTMLElement) {
    popup.style.removeProperty(NavigationMenuPopupCssVars.popupWidth);
    popup.style.removeProperty(NavigationMenuPopupCssVars.popupHeight);
    positioner.style.removeProperty(NavigationMenuPositionerCssVars.positionerWidth);
    positioner.style.removeProperty(NavigationMenuPositionerCssVars.positionerHeight);
  }

  function scheduleAutoSizeReset(popup: HTMLElement) {
    cancelAutoSizeReset(true);

    const abortController = new AbortController();
    popupAutoSizeResetRef.current.abortController = abortController;
    popupAutoSizeResetRef.current.owner = untrack(itemValue);

    runOnceAnimationsFinish(() => {
      popupAutoSizeResetRef.current.abortController = null;
      popupAutoSizeResetRef.current.owner = null;
      setAutoSizes(popup);
    }, abortController.signal);
  }

  const handleValueChange = (
    popup: HTMLElement,
    positioner: HTMLElement,
    currentWidth: number,
    currentHeight: number,
  ) => {
    cancelAutoSizeReset(true);

    clearFixedSizes(popup, positioner);

    const { width, height } = getCssDimensions(popup);
    const measuredWidth = width || prevSizeRef.current.width;
    const measuredHeight = height || prevSizeRef.current.height;

    if (currentHeight === 0 || currentWidth === 0) {
      currentWidth = measuredWidth;
      currentHeight = measuredHeight;
    }

    popup.style.setProperty(NavigationMenuPopupCssVars.popupWidth, `${currentWidth}px`);
    popup.style.setProperty(NavigationMenuPopupCssVars.popupHeight, `${currentHeight}px`);
    positioner.style.setProperty(
      NavigationMenuPositionerCssVars.positionerWidth,
      `${measuredWidth}px`,
    );
    positioner.style.setProperty(
      NavigationMenuPositionerCssVars.positionerHeight,
      `${measuredHeight}px`,
    );

    sizeFrame.request(() => {
      if (!untrack(isActiveItem)) {
        return;
      }

      popup.style.setProperty(NavigationMenuPopupCssVars.popupWidth, `${measuredWidth}px`);
      popup.style.setProperty(NavigationMenuPopupCssVars.popupHeight, `${measuredHeight}px`);

      scheduleAutoSizeReset(popup);
    });
  };

  const handleInterruptedMutationResize = (
    popup: HTMLElement,
    positioner: HTMLElement,
    currentWidth: number,
    currentHeight: number,
  ) => {
    sizeFrame.cancel();
    mutationFrame.cancel();
    cancelAutoSizeReset(true);

    if (currentWidth === 0 || currentHeight === 0) {
      return;
    }

    setSharedFixedSize(popup, positioner, currentWidth, currentHeight);

    mutationFrame.request(() => {
      mutationFrame.request(() => {
        clearFixedSizes(popup, positioner);

        const { width, height } = getCssDimensions(popup);
        const measuredWidth = width || currentWidth;
        const measuredHeight = height || currentHeight;

        setSharedFixedSize(popup, positioner, currentWidth, currentHeight);

        sizeFrame.request(() => {
          if (!untrack(isActiveItem)) {
            return;
          }

          setSharedFixedSize(popup, positioner, measuredWidth, measuredHeight);
          scheduleAutoSizeReset(popup);
        });
      });
    });
  };

  const syncCurrentSize = (popup: HTMLElement, positioner: HTMLElement) => {
    sizeFrame.cancel();
    cancelAutoSizeReset(true);

    clearFixedSizes(popup, positioner);

    const { width, height } = getCssDimensions(popup);

    if (width === 0 || height === 0) {
      return;
    }

    prevSizeRef.current = { width, height };
    setAutoSizes(popup);
    positioner.style.setProperty(NavigationMenuPositionerCssVars.positionerWidth, `${width}px`);
    positioner.style.setProperty(NavigationMenuPositionerCssVars.positionerHeight, `${height}px`);
  };

  const getMutationBaseline = (popup: HTMLElement) => {
    const popupWidth = popup.style.getPropertyValue(NavigationMenuPopupCssVars.popupWidth);
    const popupHeight = popup.style.getPropertyValue(NavigationMenuPopupCssVars.popupHeight);
    const isResizing =
      popupWidth !== '' && popupWidth !== 'auto' && popupHeight !== '' && popupHeight !== 'auto';

    if (!isResizing) {
      return { size: prevSizeRef.current, syncPositioner: false };
    }

    return {
      size: {
        width: popup.offsetWidth || prevSizeRef.current.width,
        height: popup.offsetHeight || prevSizeRef.current.height,
      },
      syncPositioner: true,
    };
  };

  createEffect(
    () => open(),
    (isOpen) => {
      if (!isOpen) {
        stickIfOpenTimeout.clear();
        mutationFrame.cancel();
        resizeFrame.cancel();
        sizeFrame.cancel();
        cancelAutoSizeReset(true);
        skipAutoSizeSyncRef.current = false;
        setPointerType('');
      }
    },
  );

  createEffect(
    () => mounted(),
    (isMounted) => {
      if (!isMounted) {
        prevSizeRef.current = DEFAULT_SIZE;
      }
    },
  );

  createRenderEffect(
    () => popupElement(),
    (popup) => {
      if (!popup || typeof ResizeObserver !== 'function') {
        return undefined;
      }

      const resizeObserver = new ResizeObserver(() => {
        prevSizeRef.current = {
          width: popup.offsetWidth,
          height: popup.offsetHeight,
        };
      });

      resizeObserver.observe(popup);

      return () => {
        resizeObserver.disconnect();
      };
    },
  );

  createEffect(
    () => ({
      open: open(),
      isActiveItem: isActiveItem(),
      popupElement: popupElement(),
      positionerElement: positionerElement(),
    }),
    (current) => {
      if (
        !current.open ||
        !current.isActiveItem ||
        !current.popupElement ||
        !current.positionerElement
      ) {
        return undefined;
      }

      const popup = current.popupElement;
      const positioner = current.positionerElement;
      const win = ownerWindow(positioner);
      function handleResize() {
        resizeFrame.cancel();
        resizeFrame.request(() => syncCurrentSize(popup, positioner));
      }

      const unsubscribe = addEventListener(win, 'resize', handleResize);

      return () => {
        resizeFrame.cancel();
        unsubscribe();
      };
    },
  );

  createEffect(
    () => ({
      popupElement: popupElement(),
      positionerElement: positionerElement(),
      isActiveItem: isActiveItem(),
      transitionStatus: transitionStatus(),
    }),
    (current) => {
      const observedElement = currentContentRef.current;

      if (
        !observedElement ||
        !current.popupElement ||
        !current.positionerElement ||
        !current.isActiveItem ||
        typeof MutationObserver !== 'function'
      ) {
        return undefined;
      }

      const popup = current.popupElement;
      const positioner = current.positionerElement;

      const mutationObserver = new MutationObserver(() => {
        if (
          current.transitionStatus === 'starting' ||
          popup.hasAttribute(TransitionStatusDataAttributes.startingStyle)
        ) {
          syncCurrentSize(popup, positioner);
          return;
        }

        const { size, syncPositioner } = getMutationBaseline(popup);

        if (syncPositioner) {
          handleInterruptedMutationResize(popup, positioner, size.width, size.height);
          return;
        }

        handleValueChange(popup, positioner, size.width, size.height);
      });

      mutationObserver.observe(observedElement, {
        childList: true,
        subtree: true,
        characterData: true,
        // `keepMounted` submenu switches update dimensions by toggling hidden
        // content rather than inserting or removing content nodes.
        attributes: true,
        attributeFilter: ['hidden'],
      });

      return () => {
        mutationObserver.disconnect();
      };
    },
  );

  createRenderEffect(
    () => ({
      open: open(),
      popupElement: popupElement(),
      positionerElement: positionerElement(),
      transitionStatus: transitionStatus(),
    }),
    (current) => {
      if (
        untrack(isActiveItem) &&
        current.open &&
        current.popupElement &&
        current.positionerElement
      ) {
        if (skipAutoSizeSyncRef.current) {
          skipAutoSizeSyncRef.current = false;
          return;
        }

        const { width, height } = getCssDimensions(current.popupElement);
        handleValueChange(current.popupElement, current.positionerElement, width, height);
      }
    },
  );

  function handleOpenChange(
    nextOpen: boolean,
    eventDetails: NavigationMenuRoot.ChangeEventDetails,
  ) {
    const isHover = eventDetails.reason === REASONS.triggerHover;

    if (!untrack(interactionsEnabled)) {
      return;
    }

    if (untrack(pointerType) === 'touch' && isHover) {
      return;
    }

    if (!nextOpen && untrack(value) !== untrack(itemValue)) {
      return;
    }

    function changeState() {
      if (isHover) {
        // Only allow "patient" clicks to close the popup if it's open.
        // If they clicked within 500ms of the popup opening, keep it open.
        setStickIfOpen(true);
        stickIfOpenTimeout.clear();
        stickIfOpenTimeout.start(PATIENT_CLICK_THRESHOLD, () => {
          setStickIfOpen(false);
        });
      }

      if (nextOpen) {
        setValue(untrack(itemValue), eventDetails);
      } else {
        setValue(null, eventDetails);
        setPointerType('');
      }
    }

    changeState();
    if (isHover) {
      // React wraps this in `flushSync`.
      flush();
    }
  }

  const context = useFloatingRootContext({
    get open() {
      return open();
    },
    onOpenChange: handleOpenChange,
    elements: {
      get reference() {
        return triggerElement();
      },
      get floating() {
        return hoverFloatingElement();
      },
    },
  });

  const hoverInteractionState = useHoverInteractionSharedState(context);
  const shouldBlockSafePolygonPointerEvents = () => pointerType() !== 'touch';

  createEffect(
    () => open(),
    (isOpen) => {
      if (!isOpen) {
        context.context.dataRef.current.openEvent = undefined;
        hoverInteractionState.pointerType = undefined;
        hoverInteractionState.interactedInside = false;
        hoverInteractionState.restTimeoutPending = false;
        hoverInteractionState.openChangeTimeout.clear();
        hoverInteractionState.restTimeout.clear();
      }

      return () => {
        clearSafePolygonPointerEventsMutation(hoverInteractionState);
      };
    },
  );

  const getInlineHandleCloseContext = () => {
    if (
      !nested ||
      untrack(positionerElement) ||
      !triggerElementRef.current ||
      !untrack(hoverFloatingElement)
    ) {
      return null;
    }

    return getHandleCloseContext(
      triggerElementRef.current,
      untrack(hoverFloatingElement) as HTMLElement,
      nodeId,
    );
  };

  function getScope() {
    if (nested && untrack(positionerElement)) {
      return null;
    }

    return triggerElementRef.current?.closest('ul') ?? null;
  }

  const hoverProps = useHoverReferenceInteraction(context, {
    get enabled() {
      return hoverInteractionsEnabled();
    },
    move: false,
    get handleClose() {
      return safePolygon({
        blockPointerEvents: shouldBlockSafePolygonPointerEvents(),
        getScope,
      });
    },
    get restMs() {
      return mounted() && positionerElement() ? 0 : delay();
    },
    get delay() {
      return { close: closeDelay() };
    },
    triggerElementRef,
    getHandleCloseContext: getInlineHandleCloseContext,
  });

  const click = useClick(context, {
    get enabled() {
      return interactionsEnabled();
    },
    get stickIfOpen() {
      return stickIfOpen();
    },
    get toggle() {
      return isActiveItemBeforeEvent;
    },
  });
  const referenceProps = createMemo(() => mergeProps(click.reference, hoverProps));

  createRenderEffect(
    () => ({ isActiveItem: isActiveItem(), triggerElement: triggerElement() }),
    (current) => {
      if (current.isActiveItem) {
        setFloatingRootContext(context);
        prevTriggerElementRef.current = current.triggerElement;
      }
    },
  );

  function handleActivation(event: MouseEvent | KeyboardEvent) {
    const currentTarget = event.currentTarget as HTMLElement;
    const prevTriggerRect = prevTriggerElementRef.current?.getBoundingClientRect();
    const currentTriggerElement = untrack(triggerElement);
    const currentValue = untrack(value);
    const currentItemValue = untrack(itemValue);
    const currentPointerType = untrack(pointerType);

    if (untrack(mounted) && prevTriggerRect && currentTriggerElement) {
      const nextTriggerRect = currentTriggerElement.getBoundingClientRect();
      const isMovingRight = nextTriggerRect.left > prevTriggerRect.left;
      const isMovingDown = nextTriggerRect.top > prevTriggerRect.top;
      const currentOrientation = untrack(orientation);

      if (currentOrientation === 'horizontal' && nextTriggerRect.left !== prevTriggerRect.left) {
        setActivationDirection(isMovingRight ? 'right' : 'left');
      } else if (currentOrientation === 'vertical' && nextTriggerRect.top !== prevTriggerRect.top) {
        setActivationDirection(isMovingDown ? 'down' : 'up');
      }
    }

    // Reset the `openEvent` to `undefined` when the active item changes so that a
    // `click` -> `hover` on new trigger -> `hover` back to old trigger doesn't unexpectedly
    // cause the popup to remain stuck open when leaving the old trigger.
    if (event.type !== 'click' && currentValue != null) {
      context.context.dataRef.current.openEvent = undefined;
    }

    if (currentPointerType === 'touch' && event.type !== 'click') {
      flush();
      return;
    }

    // Keyboard open events reach this activation path after `onKeyDown` has already set
    // the value with the `listNavigation` reason.
    if (currentValue != null && event.type !== 'keydown') {
      setValue(
        currentItemValue,
        createChangeEventDetails(
          event.type === 'mouseenter' ? REASONS.triggerHover : REASONS.triggerPress,
          event,
        ),
      );
    }

    if (
      event.type === 'mouseenter' &&
      untrack(shouldBlockSafePolygonPointerEvents) &&
      (!nested || !untrack(positionerElement)) &&
      untrack(hoverFloatingElement)
    ) {
      const floatingEl = untrack(hoverFloatingElement) as HTMLElement;
      const applyPointerEventsMutation = () => {
        const scopeElement = getScope() ?? currentTarget.ownerDocument.body;

        applySafePolygonPointerEventsMutation(hoverInteractionState, {
          scopeElement,
          referenceElement: currentTarget,
          floatingElement: floatingEl,
        });
      };

      if (currentValue != null && currentValue !== currentItemValue) {
        queueMicrotask(applyPointerEventsMutation);
      } else {
        applyPointerEventsMutation();
      }
    }

    // React wraps the activation in `flushSync`.
    flush();
  }

  const handleOpenEvent = (event: MouseEvent | KeyboardEvent) => {
    isActiveItemBeforeEvent = untrack(isActiveItem);

    if (untrack(disabled)) {
      return;
    }

    const popup = untrack(popupElement);
    const positioner = untrack(positionerElement);

    if (!popup || !positioner) {
      handleActivation(event);
      return;
    }

    const { width, height } = getCssDimensions(popup);
    const currentValue = untrack(value);
    const shouldSkipAutoSizeSync =
      currentValue != null &&
      currentValue !== untrack(itemValue) &&
      (event.type === 'click' || untrack(pointerType) !== 'touch');

    handleActivation(event);

    if (shouldSkipAutoSizeSync) {
      skipAutoSizeSyncRef.current = true;
    }

    handleValueChange(popup, positioner, width, height);
  };

  const state: NavigationMenuTriggerState = {
    get open() {
      return isActiveItem();
    },
    get disabled() {
      return disabled();
    },
  };

  function handleSetPointerType(event: PointerEvent) {
    setPointerType(event.pointerType as 'mouse' | 'touch' | 'pen' | '');
  }

  function handleTriggerPointerDown(event: PointerEvent) {
    isActiveItemBeforeEvent = untrack(isActiveItem);
    handleSetPointerType(event);
    clearSafePolygonPointerEventsMutation(hoverInteractionState);
  }

  const defaultProps: HTMLProps = {
    tabindex: 0,
    onMouseEnter: handleOpenEvent,
    onClick: handleOpenEvent,
    onPointerEnter: handleSetPointerType,
    onPointerDown: handleTriggerPointerDown,
    get 'aria-expanded'() {
      return isActiveItem() ? 'true' : 'false';
    },
    get 'aria-controls'() {
      return isActiveItem() ? popupElement()?.id : undefined;
    },
    [NAVIGATION_MENU_TRIGGER_IDENTIFIER as string]: '',
    onFocus() {
      if (!untrack(isActiveItem)) {
        return;
      }
      setViewportInert(false);
    },
    onMouseLeave() {
      if (untrack(value) == null) {
        clearSafePolygonPointerEventsMutation(hoverInteractionState);
      }
    },
    onKeyDown(event: KeyboardEvent) {
      // For nested (submenu) triggers, don't intercept arrow keys that are used for
      // navigation in the parent content. The arrow keys should be handled by the
      // parent's CompositeRoot for navigating between items.
      if (nested) {
        return;
      }

      const verticalOpenKey = untrack(direction) === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      const currentOrientation = untrack(orientation);
      const openHorizontal = currentOrientation === 'horizontal' && event.key === 'ArrowDown';
      const openVertical = currentOrientation === 'vertical' && event.key === verticalOpenKey;

      if (openHorizontal || openVertical) {
        setValue(untrack(itemValue), createChangeEventDetails(REASONS.listNavigation, event));
        handleOpenEvent(event);
        stopEvent(event);
      }
    },
    onFocusOut(event: FocusEvent) {
      if (
        untrack(positionerElement) &&
        untrack(popupElement) &&
        isOutsideMenuEvent(
          {
            currentTarget: event.currentTarget as HTMLElement,
            relatedTarget: event.relatedTarget as HTMLElement | null,
          },
          { popupElement: untrack(popupElement), rootRef, tree, nodeId },
        )
      ) {
        setValue(null, createChangeEventDetails(REASONS.focusOut, event));
      }
    },
  };

  const { getButtonProps, buttonRef } = useButton({
    get disabled() {
      return disabled();
    },
    focusableWhenDisabled: true,
    get native() {
      return nativeButton();
    },
  });

  const referenceElement = hoverFloatingElement;

  return (
    <IsolateChildren>
      <CompositeItem
        tag="button"
        render={componentProps.render}
        className={componentProps.className}
        class={componentProps.class}
        style={componentProps.style}
        state={state}
        stateAttributesMapping={pressableTriggerOpenStateMapping}
        refs={[
          (el: HTMLElement | null) => applyRef(componentProps.ref, el),
          handleTriggerElement,
          buttonRef,
        ]}
        props={[
          (merged: HTMLProps) => mergeProps(merged, referenceProps()),
          (merged: HTMLProps) => mergeProps(merged, dismissProps?.()?.reference ?? EMPTY_OBJECT),
          defaultProps,
          elementProps,
          getButtonProps,
        ]}
      />
      <Show when={isActiveItem()}>
        <FocusGuard
          ref={beforeOutsideRef}
          onFocus={(event: FocusEvent) => {
            const reference = untrack(referenceElement);
            if (reference && isOutsideEvent(event, reference)) {
              beforeInsideRef.current?.focus();
            } else {
              const prevTabbable = getPreviousTabbable(untrack(triggerElement));
              prevTabbable?.focus();
            }
          }}
        />
        <span aria-owns={viewportElement()?.id} style={ownerVisuallyHidden} />
        <FocusGuard
          ref={afterOutsideRef}
          onFocus={(event: FocusEvent) => {
            const reference = untrack(referenceElement);
            if (reference && isOutsideEvent(event, reference)) {
              setViewportInert(false);
              flush();
              const elementToFocus = afterInsideRef.current || untrack(triggerElement);
              elementToFocus?.focus();
            } else {
              let nextTabbable = getNextTabbable(untrack(triggerElement));

              if (
                nested &&
                !untrack(positionerElement) &&
                reference &&
                nextTabbable &&
                contains(reference, nextTabbable)
              ) {
                nextTabbable = getTabbableAfterElement(afterInsideRef.current);
              }

              nextTabbable?.focus();

              if (
                (!nested || untrack(positionerElement)) &&
                !contains(rootRef.current, nextTabbable)
              ) {
                setValue(null, createChangeEventDetails(REASONS.focusOut, event));
              }
            }
          }}
        />
      </Show>
    </IsolateChildren>
  );
}

export interface NavigationMenuTriggerState {
  /**
   * If `true`, the popup is open and the item is active.
   */
  open: boolean;
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean;
}

export interface NavigationMenuTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', NavigationMenuTriggerState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
}

export namespace NavigationMenuTrigger {
  export type State = NavigationMenuTriggerState;
  export type Props = NavigationMenuTriggerProps;
}

function getPlacementFromElements(
  domReferenceElement: Element,
  floatingElement: HTMLElement,
): 'top' | 'bottom' | 'left' | 'right' {
  const referenceRect = domReferenceElement.getBoundingClientRect();
  const floatingRect = floatingElement.getBoundingClientRect();
  const referenceCenterX = referenceRect.left + referenceRect.width / 2;
  const referenceCenterY = referenceRect.top + referenceRect.height / 2;
  const floatingCenterX = floatingRect.left + floatingRect.width / 2;
  const floatingCenterY = floatingRect.top + floatingRect.height / 2;
  const deltaX = floatingCenterX - referenceCenterX;
  const deltaY = floatingCenterY - referenceCenterY;

  if (Math.abs(deltaX) >= Math.abs(deltaY)) {
    return deltaX >= 0 ? 'right' : 'left';
  }

  return deltaY >= 0 ? 'bottom' : 'top';
}

function getHandleCloseContext(
  domReferenceElement: Element,
  floatingElement: HTMLElement,
  nodeId: string | undefined,
): HandleCloseContextBase {
  return {
    placement: () => getPlacementFromElements(domReferenceElement, floatingElement),
    elements: {
      domReference: () => domReferenceElement,
      floating: () => floatingElement,
    },
    nodeId: () => nodeId,
  };
}
