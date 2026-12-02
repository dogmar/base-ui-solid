import { createRenderEffect, untrack } from 'solid-js';
import { PopupTriggerMap } from '../popupTriggerMap';
import type { BaseUIChangeEventDetails } from '../../../internals/createBaseUIEventDetails';
import { useBaseUiId } from '../../../internals/useBaseUiId';
import { usePopupParentNodeId, usePopupTree } from '../tree/PopupTree';
import { FloatingRootStore } from './FloatingRootStore';
import type { FloatingRootState as State } from './FloatingRootStore';

/**
 * What `useFloatingRootStore` syncs into its store.
 *
 * Solid port note: the options object should be reactive (use getters for reactive values).
 */
export interface UseFloatingRootStoreOptions {
  /**
   * Whether the popup is open. Positioning clears the anchor while the popup isn't mounted, and
   * syncs it in again only when `open` or `elements.anchor` changes, so `open` must follow
   * `mounted`.
   * @default false
   */
  open?: boolean | undefined;
  /**
   * Called when an interaction hook requests an open change.
   */
  onOpenChange?(open: boolean, eventDetails: BaseUIChangeEventDetails<string>): void;
  /**
   * The elements to sync into the store. A key left `undefined` keeps the store's current value.
   */
  elements?:
    | {
        /**
         * The DOM element the popup is anchored to. To position against a virtual element, pass it
         * as `useAnchorPositioning`'s `anchor` instead.
         */
        anchor?: Element | null | undefined;
        /**
         * The popup's positioner element, or the popup itself when it has no positioner.
         */
        positionerElement?: HTMLElement | null | undefined;
      }
    | undefined;
  /**
   * The id of the popup's node in the popup tree, if it registers one.
   */
  nodeId?: string | undefined;
}

/**
 * Creates a `FloatingRootStore` for components that manage their open state without a popup
 * store. The open state, anchor and positioner element are synced into it from a render effect
 * whenever they change; `onOpenChange` reads the latest callback when invoked.
 */
export function useFloatingRootStore(options: UseFloatingRootStoreOptions): FloatingRootStore {
  const defaultPopupId = useBaseUiId();
  const popupTree = usePopupTree();
  const popupParentNodeId = usePopupParentNodeId();

  const store = untrack(
    () =>
      new FloatingRootStore({
        open: options.open ?? false,
        onOpenChange: (open, eventDetails) => options.onOpenChange?.(open, eventDetails),
        anchorElement: options.elements?.anchor ?? null,
        positionerElement: options.elements?.positionerElement ?? null,
        triggerElements: new PopupTriggerMap(),
        defaultPopupId: defaultPopupId(),
        popupTree,
        popupNodeId: options.nodeId,
        popupParentNodeId: popupParentNodeId(),
      }),
  );

  createRenderEffect(
    () => ({
      open: options.open ?? false,
      defaultPopupId: defaultPopupId(),
      anchor: options.elements?.anchor,
      positionerElement: options.elements?.positionerElement,
    }),
    (current) => {
      const valuesToSync = {
        open: current.open,
        defaultPopupId: current.defaultPopupId,
      } as Pick<State, 'open' | 'defaultPopupId' | 'anchorElement' | 'positionerElement'>;

      if (current.anchor !== undefined) {
        valuesToSync.anchorElement = current.anchor;
      }

      if (current.positionerElement !== undefined) {
        valuesToSync.positionerElement = current.positionerElement;
      }

      store.update(valuesToSync);
    },
  );

  store.useSyncedValues({
    popupTree,
    get popupNodeId() {
      return options.nodeId;
    },
    get popupParentNodeId() {
      return popupParentNodeId();
    },
  });

  return store;
}
