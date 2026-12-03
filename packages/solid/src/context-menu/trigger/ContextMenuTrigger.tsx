import { createEffect, omit, onCleanup } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { addEventListener } from '../../base-utils/addEventListener';
import { ownerDocument } from '../../base-utils/owner';
import { contains, getTarget } from '../../base-utils/shadowDom';
import { stopEvent } from '../../utils/popups/event';
import type { BaseUIComponentProps } from '../../internals/types';
import { useContextMenuRootContext } from '../root/ContextMenuRootContext';
import { useMenuRootContext } from '../../menu/root/MenuRootContext';
import { useRenderElement } from '../../internals/useRenderElement';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { pressableTriggerOpenStateMapping } from '../../utils/popups/popupStateMapping';
import { REASONS } from '../../internals/reasons';
import { findRootOwnerId } from '../../menu/utils/findRootOwnerId';
import { createRef } from '../../solid-utils/refs';
import type { RefObject } from '../../solid-utils/refs';
import { useTimeout } from '../../solid-utils/timers';

const LONG_PRESS_DELAY = 500;

/**
 * An area that opens the menu on right click or long press.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Context Menu](https://base-ui.com/react/components/context-menu)
 */
export function ContextMenuTrigger(componentProps: ContextMenuTrigger.Props): JSX.Element {
  const elementProps = omit(componentProps, 'render', 'className', 'class', 'style', 'ref');

  const contextMenuContext = useContextMenuRootContext(false);

  const { store } = useMenuRootContext(false);
  const open = store.useState('open');
  const disabled = store.useState('disabled');

  const triggerRef = createRef<HTMLDivElement>();
  const touchPositionRef: RefObject<{ x: number; y: number }> = createRef();
  const longPressTimeout = useTimeout();
  const allowMouseUpTimeout = useTimeout();
  const allowMouseUpRef = { current: false };
  const mouseUpAbortControllerRef: { current: AbortController | null } = { current: null };

  function handleLongPress(x: number, y: number, event: MouseEvent | TouchEvent) {
    const isTouchEvent = event.type.startsWith('touch');

    contextMenuContext.initialCursorPointRef.current = { x, y };

    contextMenuContext.setAnchor({
      getBoundingClientRect() {
        return DOMRect.fromRect({
          width: isTouchEvent ? 10 : 0,
          height: isTouchEvent ? 10 : 0,
          x,
          y,
        });
      },
    });

    allowMouseUpRef.current = false;
    contextMenuContext.actionsRef.current?.setOpen(
      true,
      createChangeEventDetails(REASONS.triggerPress, event),
    );

    allowMouseUpTimeout.start(LONG_PRESS_DELAY, () => {
      allowMouseUpRef.current = true;
    });
  }

  function handleContextMenu(event: MouseEvent) {
    if (disabled()) {
      return;
    }
    contextMenuContext.allowMouseUpTriggerRef.current = true;
    stopEvent(event);
    handleLongPress(event.clientX, event.clientY, event);
    const doc = ownerDocument(triggerRef.current);

    // Abort a listener from a previous trigger that never saw its mouseup, and scope this
    // one to a fresh controller so it's removed on unmount if the mouseup never arrives.
    mouseUpAbortControllerRef.current?.abort();
    const mouseUpAbortController = new AbortController();
    mouseUpAbortControllerRef.current = mouseUpAbortController;
    doc.addEventListener(
      'mouseup',
      (mouseEvent) => {
        contextMenuContext.allowMouseUpTriggerRef.current = false;

        if (!allowMouseUpRef.current) {
          return;
        }

        allowMouseUpTimeout.clear();
        allowMouseUpRef.current = false;

        const mouseUpTarget = getTarget(mouseEvent) as Element | null;

        if (contains(contextMenuContext.positionerRef.current, mouseUpTarget)) {
          return;
        }

        const rootId = contextMenuContext.rootId;
        if (rootId && mouseUpTarget && findRootOwnerId(mouseUpTarget) === rootId) {
          return;
        }

        contextMenuContext.actionsRef.current?.setOpen(
          false,
          createChangeEventDetails(REASONS.cancelOpen, mouseEvent),
        );
      },
      { once: true, signal: mouseUpAbortController.signal },
    );
  }

  function cancelLongPress() {
    longPressTimeout.clear();
    touchPositionRef.current = null;
  }

  function handleTouchStart(event: TouchEvent) {
    if (disabled()) {
      cancelLongPress();
      return;
    }
    contextMenuContext.allowMouseUpTriggerRef.current = false;
    if (event.touches.length !== 1) {
      cancelLongPress();
      return;
    }

    event.stopPropagation();
    const touch = event.touches[0];
    const touchPosition = { x: touch.clientX, y: touch.clientY };
    touchPositionRef.current = touchPosition;
    longPressTimeout.start(LONG_PRESS_DELAY, () => {
      handleLongPress(touchPosition.x, touchPosition.y, event);
    });
  }

  function handleTouchMove(event: TouchEvent) {
    if (event.touches.length !== 1) {
      cancelLongPress();
      return;
    }

    if (longPressTimeout.isStarted() && touchPositionRef.current) {
      const touch = event.touches[0];
      const moveThreshold = 10;

      const deltaX = Math.abs(touch.clientX - touchPositionRef.current.x);
      const deltaY = Math.abs(touch.clientY - touchPositionRef.current.y);

      if (deltaX > moveThreshold || deltaY > moveThreshold) {
        cancelLongPress();
      }
    }
  }

  // Abort a pending mouseup listener if the trigger unmounts before it fires.
  void onCleanup(() => {
    mouseUpAbortControllerRef.current?.abort();
  });

  createEffect(
    () => disabled(),
    (isDisabled) => {
      function handleDocumentContextMenu(event: MouseEvent) {
        if (isDisabled) {
          return;
        }

        const target = getTarget(event);
        const targetElement = target as HTMLElement | null;
        if (
          contains(triggerRef.current, targetElement) ||
          contains(contextMenuContext.internalBackdropRef.current, targetElement) ||
          contains(contextMenuContext.backdropRef.current, targetElement)
        ) {
          event.preventDefault();
        }
      }

      const doc = ownerDocument(triggerRef.current);
      return addEventListener(doc, 'contextmenu', handleDocumentContextMenu);
    },
  );

  const state: ContextMenuTriggerState = {
    get open() {
      return open();
    },
  };

  const element = useRenderElement('div', componentProps, {
    state,
    ref: [triggerRef],
    props: [
      {
        onContextMenu: handleContextMenu,
        onTouchStart: handleTouchStart,
        onTouchMove: handleTouchMove,
        onTouchEnd: cancelLongPress,
        onTouchCancel: cancelLongPress,
        style: {
          '-webkit-touch-callout': 'none',
        },
      },
      elementProps,
    ],
    stateAttributesMapping: pressableTriggerOpenStateMapping,
  });

  return element;
}

export interface ContextMenuTriggerState {
  /**
   * Whether the context menu is currently open.
   */
  open: boolean;
}

export interface ContextMenuTriggerProps extends BaseUIComponentProps<
  'div',
  ContextMenuTriggerState
> {}

export namespace ContextMenuTrigger {
  export type State = ContextMenuTriggerState;
  export type Props = ContextMenuTriggerProps;
}
