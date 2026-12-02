import { createRenderEffect, onCleanup, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';
import { EMPTY_OBJECT } from '../../base-utils/empty';
import type { InteractionType } from '../../base-utils/useEnhancedClickHandler';
import { FOCUSABLE_ATTRIBUTE } from './constants';
import type { HTMLProps } from '../../internals/types';
import type { Store } from '../../solid-utils/store';
import type { RefObject } from '../../solid-utils/refs';
import type {
  PopupStoreState,
  PopupStoreContext,
  popupStoreSelectors,
  PopupTriggerDataStore,
} from './store';

export const FOCUSABLE_POPUP_PROPS = {
  tabindex: -1,
  [FOCUSABLE_ATTRIBUTE]: '',
} satisfies HTMLProps<HTMLElement> & Record<typeof FOCUSABLE_ATTRIBUTE, string>;

/**
 * Returns the default `initialFocus` resolver for a popup. When opened by touch it focuses the
 * popup element itself to prevent the virtual keyboard from opening (required for Android
 * specifically; iOS handles this automatically). Otherwise it falls back to the default behavior.
 */
export function createDefaultInitialFocus(popupRef: RefObject<HTMLElement>) {
  return (interactionType: InteractionType) =>
    interactionType === 'touch' ? popupRef.current : true;
}

function syncTriggerCount(store: PopupTriggerDataStore<PopupStoreState<unknown>>) {
  const triggerCount = store.context.triggerElements.size;
  if (store.select('open') && store.state.triggerCount !== triggerCount) {
    store.set('triggerCount', triggerCount);
  }
}

/**
 * Returns a stable callback ref that registers/unregisters the trigger element in the store.
 *
 * Stable so a downstream ref merger that retains the callback it was first given still reaches the
 * trigger's current store. The registration is tracked as a `(store, id, element)` triple, so
 * unregistering targets the store the element was actually registered in.
 *
 * Since the callback never changes, the caller must re-run it from a render effect keyed on the
 * trigger id (and re-create the trigger scope when the store changes) to migrate an
 * already-registered element.
 *
 * @param id Accessor for the id of the trigger.
 * @param store The Store instance where the trigger should be registered.
 */
export function useTriggerRegistration<State extends PopupStoreState<unknown>>(
  id: Accessor<string | undefined>,
  store: PopupTriggerDataStore<State>,
) {
  let registration: {
    store: PopupTriggerDataStore<State>;
    id: string;
    element: Element;
  } | null = null;

  return (element: Element | null) => {
    const currentId = untrack(id);

    if (registration !== null) {
      if (
        registration.element === element &&
        registration.store === store &&
        registration.id === currentId
      ) {
        // Already registered where it belongs, so the caller's migration effect is free on mount.
        return;
      }

      const previousRegistration = registration;
      registration = null;
      const registeredStore = previousRegistration.store;
      if (
        registeredStore.context.triggerElements.getById(previousRegistration.id) ===
        previousRegistration.element
      ) {
        registeredStore.context.triggerElements.delete(previousRegistration.id);
        syncTriggerCount(registeredStore);
      }
    }

    if (element !== null && currentId !== undefined) {
      registration = { store, id: currentId, element };
      store.context.triggerElements.add(currentId, element);
      syncTriggerCount(store);
    }
  };
}

/**
 * Sets up trigger data forwarding to the store.
 *
 * @param triggerId Accessor for the id of the trigger.
 * @param triggerElementRef Ref for the trigger DOM element.
 * @param store The Store instance managing the popup state.
 * @param stateUpdates An object (with getters for reactive fields) with state updates to apply
 * when the trigger is active.
 */
export function useTriggerDataForwarding<
  State extends PopupStoreState<unknown>,
  const Key extends keyof Omit<State, 'activeTriggerId' | 'activeTriggerElement'>,
>(
  triggerId: Accessor<string | undefined>,
  triggerElementRef: RefObject<Element>,
  store: PopupTriggerDataStore<State>,
  stateUpdates: Pick<State, Key>,
) {
  const isMountedByThisTrigger = store.useState('isMountedByTrigger', triggerId);

  const baseRegisterTrigger = useTriggerRegistration(triggerId, store);

  const stateUpdateKeys = Object.keys(stateUpdates) as Key[];
  const readStateUpdates = () => {
    const snapshot = {} as Pick<State, Key>;
    for (const key of stateUpdateKeys) {
      snapshot[key] = stateUpdates[key];
    }
    return snapshot;
  };

  // Applies trigger-owned state (active-trigger ownership and payload) when the trigger registers.
  // It reads the latest values when invoked.
  const applyTriggerData = (element: Element) => {
    const open = store.select('open');
    const activeTriggerId = store.select('activeTriggerId');
    const currentTriggerId = untrack(triggerId);

    if (activeTriggerId === currentTriggerId) {
      const changes = {
        activeTriggerElement: element,
        ...(open ? untrack(readStateUpdates) : null),
      } as Pick<Readonly<State>, Key | 'activeTriggerElement'>;
      store.update(changes);
      return;
    }

    if (activeTriggerId == null && open && !store.state.openedWithoutTrigger) {
      // If a popup is already open, a detached trigger can mount before any active trigger
      // has been established. Claim the first registered trigger so trigger-owned focus
      // management and ARIA relationships work. A popup opened deliberately without a trigger
      // stays unassociated so the trigger's `payload` does not replace the programmatic one.
      const changes = {
        activeTriggerId: currentTriggerId ?? null,
        activeTriggerElement: element,
        ...untrack(readStateUpdates),
      } as Pick<Readonly<State>, Key | 'activeTriggerId' | 'activeTriggerElement'>;
      store.update(changes);
    }
  };

  // Stable, so the merged ref on the rendered element keeps its identity for the trigger's whole
  // lifetime.
  const registerTrigger = (element: Element | null) => {
    baseRegisterTrigger(element);
    if (element) {
      applyTriggerData(element);
    }
  };

  // The ref does not re-fire on an id change, so migrate here instead: unregister the previous
  // registration, then register the element the trigger still renders under the current id.
  createRenderEffect(
    () => triggerId(),
    () => {
      registerTrigger(triggerElementRef.current);
    },
  );
  void onCleanup(() => registerTrigger(null));

  // Apply the trigger's data in the same store update that makes this trigger own the mounted
  // popup. The popup subtree mounts during the following flush, before any effect callback runs,
  // and some of it reads trigger data once at setup (a submenu's floating parent node id, for
  // example), so the render effect below would land too late for those reads.
  let appliedForMount = false;
  const unsubscribe = store.subscribe(() => {
    const mountedByThis = store.select('isMountedByTrigger', untrack(triggerId));
    if (!mountedByThis) {
      appliedForMount = false;
      return;
    }
    if (appliedForMount) {
      return;
    }
    appliedForMount = true;
    store.update({
      activeTriggerElement: triggerElementRef.current,
      ...untrack(readStateUpdates),
    } as Pick<Readonly<State>, Key | 'activeTriggerElement'>);
  });
  void onCleanup(unsubscribe);

  createRenderEffect(
    () => ({ mountedByThis: isMountedByThisTrigger(), updates: readStateUpdates() }),
    (current) => {
      if (current.mountedByThis) {
        const changes = {
          activeTriggerElement: triggerElementRef.current,
          ...current.updates,
        } as Pick<Readonly<State>, Key | 'activeTriggerElement'>;
        store.update(changes);
      }
    },
  );

  return { registerTrigger, isMountedByThisTrigger };
}

type PopupInteractionPropKey = 'activeTriggerProps' | 'inactiveTriggerProps' | 'popupProps';

export function usePopupInteractionProps<
  State extends PopupStoreState<unknown>,
  const Key extends keyof State,
>(
  store: Store<Readonly<State>, PopupStoreContext<never>, typeof popupStoreSelectors>,
  statePart: Pick<State, Key | PopupInteractionPropKey>,
) {
  store.useSyncedValues(statePart as Pick<Readonly<State>, Key | PopupInteractionPropKey>);

  void onCleanup(() => {
    store.update({
      activeTriggerProps: EMPTY_OBJECT,
      inactiveTriggerProps: EMPTY_OBJECT,
      popupProps: EMPTY_OBJECT,
    } as Pick<Readonly<State>, PopupInteractionPropKey>);
  });
}
