import { createEffect, createRenderEffect, onCleanup } from 'solid-js';
import { isElement } from '@floating-ui/utils/dom';
import { addEventListener } from '../../../base-utils/addEventListener';
import { mergeCleanups } from '../../../base-utils/mergeCleanups';
import { useTimeout } from '../../../solid-utils/timers';
import { createChangeEventDetails } from '../../../internals/createBaseUIEventDetails';
import { REASONS } from '../../../internals/reasons';
import type { PopupInteractionStore } from '../types';
import { getHoverIntent } from './hoverIntent';

export type UseHoverPopupInteractionProps = {
  /**
   * Whether the Hook is enabled, including all internal Effects and event
   * handlers.
   * @default true
   */
  enabled?: boolean | undefined;
  /**
   * Waits for the specified time when the event listener runs before changing
   * the `open` state.
   * @default 0
   */
  closeDelay?: number | (() => number) | undefined;
};

/**
 * Provides hover interactions that should be attached to the popup's positioner element.
 *
 * Solid port note: `parameters` should be a reactive object (use getters for reactive values).
 */
export function useHoverPopupInteraction(
  store: PopupInteractionStore,
  parameters: UseHoverPopupInteractionProps = {},
): void {
  const enabledOption = () => parameters.enabled ?? true;
  const closeDelayOption = () => parameters.closeDelay ?? 0;

  const open = store.useState('open');
  const positionerElement = store.useState('positionerElement');
  const anchorElement = store.useState('anchorElement');

  const tree = store.useState('popupTree');
  // The node whose open descendants keep this popup open: its own node, or for a popup that
  // doesn't register one, the node it's nested in.
  const nodeId = store.useState('popupNodeId');
  const parentNodeId = store.useState('popupParentNodeId');
  const ownerNodeId = () => nodeId() ?? parentNodeId();
  const intent = getHoverIntent(store);

  const childClosedTimeout = useTimeout();

  createRenderEffect(
    () => open(),
    (isOpen) => {
      if (!isOpen) {
        intent.reset();
      }
    },
  );

  void onCleanup(() => {
    intent.cancelPendingOpen();
    intent.restoreOutsidePointerEvents();
  });

  createRenderEffect(
    () => ({
      enabled: enabledOption(),
      open: open(),
      anchorElement: anchorElement(),
      positionerElement: positionerElement(),
      tree: tree(),
      ownerNodeId: ownerNodeId(),
    }),
    (current) => {
      if (!current.enabled) {
        return undefined;
      }

      if (
        current.open &&
        isElement(current.anchorElement) &&
        current.positionerElement &&
        intent.blockOutsidePointerEventsForPopup(
          current.anchorElement as HTMLElement | SVGSVGElement,
          current.positionerElement,
          current.tree,
          current.ownerNodeId,
        )
      ) {
        return intent.restoreOutsidePointerEvents;
      }

      return undefined;
    },
  );

  createEffect(
    () => ({
      enabled: enabledOption(),
      positionerElement: positionerElement(),
      tree: tree(),
      ownerNodeId: ownerNodeId(),
    }),
    (current) => {
      if (!current.enabled) {
        return undefined;
      }

      const { tree: currentTree, ownerNodeId: currentOwnerNodeId } = current;

      function hasParentChildren() {
        return !!(currentOwnerNodeId && currentTree?.descendants(currentOwnerNodeId).length);
      }

      function onFloatingMouseEnter() {
        intent.onPopupMouseEnter();
        childClosedTimeout.clear();
        currentTree?.events.off('nodeHoverClose', onNodeClosed);
      }

      function onFloatingMouseLeave(event: MouseEvent) {
        if (hasParentChildren() && currentTree) {
          currentTree.events.on('nodeHoverClose', onNodeClosed);
          return;
        }

        intent.onPopupMouseLeave(event, closeDelayOption());
      }

      function onPopupPointerDown(event: PointerEvent) {
        intent.onPopupPointerDown(event);
      }

      function onNodeClosed(event: MouseEvent) {
        if (!currentTree || !currentOwnerNodeId || hasParentChildren()) {
          return;
        }
        // Allow the mouseenter event to fire in case child was closed because mouse moved into parent.
        childClosedTimeout.start(0, () => {
          currentTree.events.off('nodeHoverClose', onNodeClosed);
          store.setOpen(false, createChangeEventDetails(REASONS.triggerHover, event));
          currentTree.events.emit('nodeHoverClose', event);
        });
      }

      const floating = current.positionerElement;
      return mergeCleanups(
        floating && addEventListener(floating, 'mouseenter', onFloatingMouseEnter),
        floating && addEventListener(floating, 'mouseleave', onFloatingMouseLeave),
        floating && addEventListener(floating, 'pointerdown', onPopupPointerDown, true),
        () => {
          currentTree?.events.off('nodeHoverClose', onNodeClosed);
        },
      );
    },
  );
}
