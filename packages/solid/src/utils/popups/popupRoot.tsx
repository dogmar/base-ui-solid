import { createEffect, createRenderEffect, onCleanup, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { InteractionType } from '../../base-utils/useEnhancedClickHandler';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { useUnmountAfterClose } from '../../internals/useUnmountAfterClose';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import type { Store } from '../../solid-utils/store';
import { applyRef } from '../../solid-utils/refs';
import type { RefObject } from '../../solid-utils/refs';
import { usePopupParentNodeId, usePopupTree } from './tree/PopupTree';
import type {
  PopupStoreState,
  PopupStoreContext,
  PopupStoreSelectors,
  popupStoreSelectors,
  PopupTriggerDataStore,
} from './store';

/**
 * The props every popup Root shares.
 *
 * Solid port note: Roots receive these through their reactive `componentProps`.
 */
export interface PopupRootProps<StoreT extends PopupRootStore> {
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: StoreT['context']['onOpenChange'] | undefined;
  onOpenChangeComplete?: ((open: boolean) => void) | undefined;
  actionsRef?: RefObject<PopupRootActions> | undefined;
  triggerId?: string | null | undefined;
  defaultTriggerId?: string | null | undefined;
}

export interface PopupRootActions {
  unmount: () => void;
  close: () => void;
}

/**
 * The store state a popup Root derives from its props when it creates the store.
 */
export type PopupRootInitialState = Pick<
  PopupStoreState<unknown>,
  'open' | 'openProp' | 'activeTriggerId' | 'triggerIdProp'
>;

export interface UsePopupRootOptions {
  /**
   * Whether the popup closes when its active trigger unmounts. Reactive; use a getter.
   * @default false
   */
  closeOnActiveTriggerUnmount?: boolean | undefined;
  /**
   * Whether a popup that mounts already open still plays its enter transition.
   * See `useOpenStateTransitions`.
   * @default false
   */
  animateInitialOpen?: boolean | undefined;
  /**
   * Whether the popup renders as closed. Its open state in the store is left as it is.
   * Reactive; use a getter.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * Whether the Root creates the id of the popup's node in the popup tree. Its Positioner
   * registers the node under that id.
   * @default false
   */
  ownsTreeNode?: boolean | undefined;
}

/**
 * The popup store members a popup Root relies on.
 */
type PopupRootStore = Store<
  // `any`, not `Readonly<PopupStoreState<unknown>>`: the Solid `Store` tracks its state through
  // private function-typed properties, which make it invariant in `State`, so a store with a
  // richer state shape would never satisfy the constraint (React's `Store` is method-based and
  // therefore bivariant). The helpers regain precision through `StoreT` inference per call site.
  any,
  PopupStoreContext<never>,
  PopupStoreSelectors
> & {
  setOpen(
    open: boolean,
    eventDetails: BaseUIChangeEventDetails<typeof REASONS.imperativeAction | typeof REASONS.none>,
  ): void;
  applyOpenProp(openProp: boolean | undefined): void;
  resetOnUnmount(): void;
};

/**
 * Runs what every popup Root does for its popup, in the order it needs: it creates the store,
 * syncs the controlled props and callbacks, keeps the active trigger current, runs the open and
 * close transitions, and exposes the `actionsRef` actions.
 *
 * @param props The props every popup Root shares (the Root's reactive `componentProps`).
 * @param createStore Builds the store exactly once, from the state the props describe and the
 *   default popup id. The store belongs to the Root, not to its handle: the handle attaches to it,
 *   so swapping the handle re-attaches rather than recreating state. The props only seed it;
 *   controlled props are synced after creation.
 * @param options What differs between popup Roots.
 * @returns The store, and the open and mounted state, payload and transition status it renders.
 */
export function usePopupRoot<StoreT extends PopupRootStore>(
  props: PopupRootProps<StoreT>,
  createStore: (initialState: PopupRootInitialState, defaultPopupId: string | undefined) => StoreT,
  options: UsePopupRootOptions = {},
) {
  const defaultPopupId = useBaseUiId();
  return usePopupRootWithPopupId(props, createStore, defaultPopupId, options);
}

/**
 * `usePopupRoot` for a Root that supplies its own default popup id instead of a generated one.
 *
 * @param defaultPopupId Accessor for the default popup id, or resolving `undefined` to leave the
 *   popup without one.
 */
export function usePopupRootWithPopupId<StoreT extends PopupRootStore>(
  props: PopupRootProps<StoreT>,
  createStore: (initialState: PopupRootInitialState, defaultPopupId: string | undefined) => StoreT,
  defaultPopupId: Accessor<string | undefined>,
  options: UsePopupRootOptions = {},
) {
  const disabled = () => options.disabled ?? false;

  const store = usePopupRootStore(
    (initialPopupId) =>
      createStore(
        {
          open: untrack(() => props.defaultOpen) ?? false,
          openProp: untrack(() => props.open),
          activeTriggerId: untrack(() => props.defaultTriggerId) ?? null,
          triggerIdProp: untrack(() => props.triggerId),
        },
        initialPopupId,
      ),
    defaultPopupId,
    untrack(() => options.ownsTreeNode),
  );

  const transitionOpen = usePopupRootOpenState(store, props, disabled);
  store.useControlledProp('triggerIdProp', () => props.triggerId);
  // Root logic reads the open state from the store, in step with the active trigger and the other
  // values it syncs there. Only the transitions read the controlled prop as soon as it changes.
  const openState = store.useState('open');
  const open = () => !disabled() && openState();
  const mounted = store.useState('mounted');
  const payload = store.useState('payload') as Accessor<StoreT['state']['payload']>;

  useImplicitActiveTrigger(store, {
    get closeOnActiveTriggerUnmount() {
      return options.closeOnActiveTriggerUnmount ?? false;
    },
  });
  const transitionStatus = usePopupRootTransitions(
    store,
    transitionOpen,
    props,
    untrack(() => options.animateInitialOpen) ?? false,
  );

  return { store, open, mounted, payload, transitionStatus };
}

/**
 * `usePopupRoot` for a popup that has a single anchor and no triggers to track, such as a Select
 * or a Combobox: it leaves out the trigger props and the active trigger.
 *
 * @param popupRef The element whose closing animations are awaited before the popup unmounts.
 *   Defaults to the store's `popupRef`.
 */
export function useSingleAnchorPopupRoot<StoreT extends PopupRootStore>(
  props: Omit<PopupRootProps<StoreT>, 'triggerId' | 'defaultTriggerId'>,
  createStore: (initialState: PopupRootInitialState, defaultPopupId: string | undefined) => StoreT,
  popupRef?: RefObject<HTMLElement>,
) {
  const store = usePopupRootStore(
    (initialPopupId) =>
      createStore(
        {
          open: untrack(() => props.defaultOpen) ?? false,
          openProp: untrack(() => props.open),
          activeTriggerId: null,
          triggerIdProp: undefined,
        },
        initialPopupId,
      ),
    useBaseUiId(),
  );

  const open = usePopupRootOpenState(store, props, () => false);
  const transitionStatus = usePopupRootTransitions(store, open, props, false, popupRef);

  return { store, open, transitionStatus };
}

/**
 * Syncs the controlled `open` prop and the open change callbacks, and returns whether the popup
 * renders as open.
 */
function usePopupRootOpenState<StoreT extends PopupRootStore>(
  store: StoreT,
  props: Pick<PopupRootProps<StoreT>, 'open' | 'onOpenChange' | 'onOpenChangeComplete'>,
  disabled: Accessor<boolean>,
): Accessor<boolean> {
  store.useControlledProp('openProp', () => props.open);

  store.useContextCallback('onOpenChange', () => props.onOpenChange);

  const openState = store.useState('open');
  // The store receives a controlled `open` prop in a render effect, a step after the Root renders
  // with it, so the transitions read the prop itself.
  const open = () => !disabled() && (props.open ?? openState());
  store.context.onOpenChangeComplete = (nextOpen) => {
    // A child may finish its enter effect after a controlled Root closed in the same flush.
    if (nextOpen === untrack(open)) {
      props.onOpenChangeComplete?.(nextOpen);
    }
  };
  return open;
}

/**
 * Runs the open and close transitions and exposes the `actionsRef` actions.
 */
function usePopupRootTransitions<StoreT extends PopupRootStore>(
  store: StoreT,
  open: Accessor<boolean>,
  props: Pick<PopupRootProps<StoreT>, 'open' | 'actionsRef'>,
  animateInitialOpen: boolean,
  popupRef?: RefObject<HTMLElement>,
) {
  const { forceUnmount, transitionStatus } = useOpenStateTransitions(
    open,
    store,
    () => props.open,
    animateInitialOpen,
    popupRef,
  );

  const actions: PopupRootActions = {
    unmount: forceUnmount,
    close: () => store.setOpen(false, createChangeEventDetails(REASONS.imperativeAction)),
  };
  createRenderEffect(
    () => props.actionsRef,
    (ref) => {
      applyRef(ref, actions);
    },
  );

  return transitionStatus;
}

/**
 * Renders what a popup Root renders inside its context provider, in the order it needs:
 *
 * 1. The handle attachment, so its render effect runs before its descendants' and they can call
 *    the handle during the Root's initial pass.
 * 2. The interactions.
 * 3. `children`, called with the payload when it's a function.
 */
export function renderPopupRootChildren<StoreT, Payload>(parameters: {
  store: StoreT;
  handle: PopupRootStoreHandle<StoreT> | undefined;
  interactions?: JSX.Element | undefined;
  children: JSX.Element | PayloadChildRenderFunction<Payload>;
  payload: Accessor<Payload | undefined>;
}): JSX.Element {
  const { store, handle, interactions, children, payload } = parameters;

  return (
    <>
      {handle && <PopupHandleAttachment handle={handle} store={store} />}
      {interactions}
      {typeof children === 'function'
        ? (children as PayloadChildRenderFunction<Payload>)({
            get payload() {
              return payload();
            },
          })
        : children}
    </>
  );
}

export type PayloadChildRenderFunction<Payload> = (arg: {
  payload: Payload | undefined;
}) => JSX.Element;

/**
 * The subset of a popup handle that a Root needs to bind its store to. Both the real handle classes
 * and any test double satisfy it.
 */
export interface PopupRootStoreHandle<StoreT> {
  attachStore(store: StoreT): () => void;
}

/**
 * Creates and owns a popup store on behalf of a Root part. The store is created exactly once, with
 * controlled props and root state synced separately after creation. Keeps the default popup id and
 * the popup's place in the popup tree current, and returns the store.
 *
 * @param createStore Factory that builds the store. Called exactly once, receiving the default
 * popup id resolved on setup.
 * @param defaultPopupId Accessor for the default popup id.
 * @param ownsTreeNode Whether the Root creates the id of the popup's node in the popup tree.
 */
function usePopupRootStore<StoreT extends PopupRootStore>(
  createStore: (defaultPopupId: string | undefined) => StoreT,
  defaultPopupId: Accessor<string | undefined>,
  ownsTreeNode?: boolean,
): StoreT {
  const popupTree = usePopupTree();
  const popupParentNodeId = usePopupParentNodeId();
  const generatedNodeId = useBaseUiId();
  const popupNodeId = ownsTreeNode ? generatedNodeId : () => undefined;

  const store = untrack(() => {
    const createdStore = createStore(defaultPopupId());
    // Nothing subscribes to a store that was just created, so this notifies no one, and the
    // first pass already reads the popup's place in the tree.
    createdStore.update({
      popupTree,
      popupNodeId: popupNodeId(),
      popupParentNodeId: popupParentNodeId(),
    });
    return createdStore;
  });

  store.useSyncedValue('defaultPopupId', defaultPopupId);
  store.useSyncedValues({
    popupTree,
    get popupNodeId() {
      return popupNodeId();
    },
    get popupParentNodeId() {
      return popupParentNodeId();
    },
  });

  return store;
}

/**
 * Attaches a Root's store to a handle for this component's mounted lifetime. Popup Roots render
 * it before their interactions and user children so its render effect runs before descendant
 * effects, letting descendants call the handle during the Root's initial pass.
 *
 * Popup Roots must render this component only when a handle is present so handle-less Roots avoid
 * creating the extra effect.
 */
export function PopupHandleAttachment<StoreT>(props: {
  handle: PopupRootStoreHandle<StoreT>;
  store: StoreT;
}): JSX.Element {
  // Guarded manually per PORTING.md rule 20a: a render effect's apply phase may
  // re-run with an unchanged computed value, and re-attaching would churn the
  // handle's attachment stack.
  let detach: (() => void) | undefined;
  let lastAttached: { handle: PopupRootStoreHandle<StoreT>; store: StoreT } | undefined;

  createRenderEffect(
    () => ({ handle: props.handle, store: props.store }),
    (current) => {
      if (
        lastAttached &&
        lastAttached.handle === current.handle &&
        lastAttached.store === current.store
      ) {
        return;
      }
      lastAttached = current;
      detach?.();
      detach = current.handle.attachStore(current.store);
    },
  );

  void onCleanup(() => {
    detach?.();
    detach = undefined;
  });

  return null;
}

/**
 * Keeps trigger registration state synchronized while the popup is open.
 *
 * When a popup opens without an explicit trigger id and exactly one trigger is registered, that
 * trigger is claimed as the active trigger, unless the open request deliberately carried no trigger
 * (`openedWithoutTrigger`). When the active trigger id is still registered but its
 * element changed, the active element is refreshed. When the active trigger id is missing from the
 * registry but the same element is still registered under a different id (e.g. the rendered trigger
 * carries its own DOM `id` that differs from Base UI's internal trigger id), the active id is
 * reassociated to the registered id instead of being treated as lost. When the active trigger
 * unregisters, the default path preserves existing ownership so non-closing popup families do not
 * silently claim a different trigger while staying open.
 *
 * If `closeOnActiveTriggerUnmount` is enabled, unregistering a previously resolved active trigger
 * requests a close after a microtask so a same-tick replacement trigger with the same id can
 * register first. An active trigger id that has not matched a registered trigger yet is treated as
 * pending and does not request a close.
 *
 * This should be called on the Root part.
 *
 * @param store The Store instance managing the popup state.
 * @param options Options for active trigger unmount behavior (reactive object).
 */
export function useImplicitActiveTrigger<State extends PopupStoreState<unknown>>(
  store: PopupTriggerDataStore<State> & {
    setOpen(open: boolean, eventDetails: BaseUIChangeEventDetails<typeof REASONS.none>): void;
  },
  options: {
    closeOnActiveTriggerUnmount?: boolean | undefined;
  } = {},
) {
  const needsInitialTrigger = untrack(
    () => store.select('open') && store.select('activeTriggerId') == null,
  );
  createEffect(
    () => undefined,
    () => {
      if (
        !needsInitialTrigger ||
        !store.select('open') ||
        store.state.triggerIdProp != null ||
        store.state.openChangeReason !== null ||
        store.state.openedWithoutTrigger
      ) {
        return;
      }
      // Detached triggers rebind to the root in reactive scheduling order. Once their DOM is
      // mounted, choose the first trigger in document order for an initially open popup.
      let first: [string, Element] | undefined;
      for (const entry of store.context.triggerElements.entries()) {
        if (!first) {
          first = entry;
          continue;
        }
        const position = first[1].compareDocumentPosition(entry[1]);
        // DOCUMENT_POSITION_PRECEDING (2), excluding disconnected trees (1).
        // eslint-disable-next-line no-bitwise -- DOM comparison flags are a bitmask.
        if ((position & 1) === 0 && (position & 2) !== 0) {
          first = entry;
        }
      }
      if (first) {
        store.update({ activeTriggerId: first[0], activeTriggerElement: first[1] });
      }
    },
  );

  // Distinguishes a trigger that unmounted from a new active trigger that has not hydrated yet.
  let resolvedActiveTriggerId: string | null = null;
  const open = store.useState('open');
  const reactiveTriggerCount = store.useState('triggerCount');
  // Subscribe to the active trigger id so the reconciliation below reruns when ownership moves to
  // another trigger while the popup stays open (e.g. a focus/hover handoff between triggers).
  const activeTriggerId = store.useState('activeTriggerId');
  // Subscribe to the active trigger element so the reconciliation reruns when a pending active
  // trigger registers while the trigger count nets out unchanged (registration forwards the
  // element to the store when the registering trigger matches the active id). Without this, the
  // id would never be marked resolved and a later genuine unmount would be misclassified as
  // pending, disabling `closeOnActiveTriggerUnmount`.
  const reactiveActiveTriggerElement = store.useState('activeTriggerElement');

  createRenderEffect(
    () => ({
      open: open(),
      triggerCount: reactiveTriggerCount(),
      activeTriggerId: activeTriggerId(),
      activeTriggerElement: reactiveActiveTriggerElement(),
      closeOnActiveTriggerUnmount: options.closeOnActiveTriggerUnmount ?? false,
    }),
    (current) => {
      const { closeOnActiveTriggerUnmount } = current;

      if (!current.open) {
        resolvedActiveTriggerId = null;
        if (store.state.triggerCount !== 0) {
          store.set('triggerCount', 0);
        }
        // The flag is cleared only here, once the popup is effectively closed: a controlled root
        // may decline a close request and stay open, and a controlled close never reaches
        // `createPopupOpenState` at all.
        if (store.state.openedWithoutTrigger) {
          store.set('openedWithoutTrigger', false as State['openedWithoutTrigger']);
        }
        return;
      }

      const triggerCount = store.context.triggerElements.size;
      const stateUpdates = {} as Pick<
        State,
        'triggerCount' | 'activeTriggerId' | 'activeTriggerElement'
      >;

      if (store.state.triggerCount !== triggerCount) {
        stateUpdates.triggerCount = triggerCount;
      }

      const currentActiveTriggerId = store.select('activeTriggerId');
      let lostActiveTriggerId: string | null = null;

      if (currentActiveTriggerId) {
        const activeTriggerElement = store.context.triggerElements.getById(currentActiveTriggerId);
        if (!activeTriggerElement) {
          for (const [triggerId, triggerElement] of store.context.triggerElements.entries()) {
            if (triggerElement === store.state.activeTriggerElement) {
              stateUpdates.activeTriggerId = triggerId;
              stateUpdates.activeTriggerElement = triggerElement;
              resolvedActiveTriggerId = triggerId;
              break;
            }
          }

          if (stateUpdates.activeTriggerId === undefined) {
            if (resolvedActiveTriggerId === currentActiveTriggerId) {
              lostActiveTriggerId = currentActiveTriggerId;
            } else {
              resolvedActiveTriggerId = null;
            }
          }
        } else {
          resolvedActiveTriggerId = currentActiveTriggerId;
          if (activeTriggerElement !== store.state.activeTriggerElement) {
            stateUpdates.activeTriggerElement = activeTriggerElement;
          }
        }
      } else {
        resolvedActiveTriggerId = null;
      }

      if (
        !lostActiveTriggerId &&
        !currentActiveTriggerId &&
        !store.state.openedWithoutTrigger &&
        triggerCount === 1
      ) {
        const iteratorResult = store.context.triggerElements.entries().next();
        if (!iteratorResult.done) {
          const [implicitTriggerId, implicitTriggerElement] = iteratorResult.value;
          stateUpdates.activeTriggerId = implicitTriggerId;
          stateUpdates.activeTriggerElement = implicitTriggerElement;
          resolvedActiveTriggerId = implicitTriggerId;
        }
      }

      if (
        stateUpdates.triggerCount !== undefined ||
        stateUpdates.activeTriggerId !== undefined ||
        stateUpdates.activeTriggerElement !== undefined
      ) {
        store.update(stateUpdates);
      }

      if (lostActiveTriggerId) {
        if (closeOnActiveTriggerUnmount) {
          // Defer so a same-tick replacement trigger with the same id can register first.
          queueMicrotask(() => {
            if (
              store.select('open') &&
              store.select('activeTriggerId') === lostActiveTriggerId &&
              !store.context.triggerElements.getById(lostActiveTriggerId)
            ) {
              const eventDetails = createChangeEventDetails(REASONS.none);
              store.setOpen(false, eventDetails);
              // If closing is canceled, keep the previous active trigger ownership for the
              // still-open popup instead of claiming another trigger implicitly.
              if (!eventDetails.isCanceled) {
                store.update({
                  activeTriggerId: null,
                  activeTriggerElement: null,
                } as Pick<State, 'activeTriggerId' | 'activeTriggerElement'>);
              }
            }
          });
        }
      }
    },
  );
}

/**
 * Manages the mounted state of the popup.
 * Sets up the transition status listeners and handles unmounting when needed.
 * Updates the `mounted`, `transitionStatus`, and `preventUnmountingOnClose` states in the store.
 *
 * @param open Accessor for whether the popup is open.
 * @param store The Store instance managing the popup state. It resets its open session through
 *   `resetOnUnmount` once the popup unmounts.
 * @param openProp Accessor for the Root's `open` prop. Pass the prop itself, not the store's
 *   `openProp`: the store only receives it in a render effect, which is a step too late for the
 *   reset below.
 * @param animateInitialOpen Whether a popup that mounts already open should still play its enter
 *   transition. Defaults to `false`, so content that was open on the first render (a `defaultOpen`
 *   popup on page load, SSR'd markup) appears without animating. Opt in for popups whose subtree
 *   only mounts in response to something the user did, such as a submenu inside a menu popup.
 * @param popupRef The element whose closing animations are awaited before unmounting.
 *
 * @returns The transition status, and a function to forcibly unmount the popup. That function is a
 *   no-op once the popup is already unmounted, so calling it after the automatic unmount doesn't
 *   repeat the completion callback.
 */
function useOpenStateTransitions<State extends PopupStoreState<unknown>>(
  open: Accessor<boolean>,
  store: Store<Readonly<State>, PopupStoreContext<never>, typeof popupStoreSelectors> & {
    applyOpenProp(openProp: boolean | undefined): void;
    resetOnUnmount(): void;
  },
  openProp: Accessor<boolean | undefined>,
  animateInitialOpen?: boolean,
  popupRef: RefObject<HTMLElement> = store.context.popupRef,
) {
  // In controlled mode, `state.open` holds the last open-change request instead of the open state,
  // and a change through the prop doesn't reset it. Reconcile the two in the pass that receives
  // the prop, so `true` on unmount means a request made since the prop last closed the popup.
  // Parts read `open` through the store, where the prop is synced in a render effect, so none of
  // them sees the new open state before this runs.
  createRenderEffect(
    () => openProp(),
    (value) => {
      store.applyOpenProp(value);
    },
  );

  const preventUnmountOnClose = store.useState('preventUnmountingOnClose');

  const { mounted, transitionStatus, forceUnmount } = useUnmountAfterClose({
    get open() {
      return open();
    },
    ref: popupRef,
    // The popup part writes its element to the store as it attaches.
    subscribeToAttach: store.subscribe as (listener: () => void) => () => void,
    get preventUnmountOnClose() {
      return preventUnmountOnClose();
    },
    setPreventUnmountOnClose: (value) =>
      store.set('preventUnmountingOnClose', value as State['preventUnmountingOnClose']),
    animateInitialOpen,
    onUnmount() {
      store.resetOnUnmount();
      store.context.onOpenChangeComplete?.(false);
    },
  });

  // Seed the Root-owned store before parts subscribe, matching the hook's initial mounted state.
  // Otherwise, an initially open Root looks like a reopen until the render effect syncs the store.
  untrack(() => {
    store.set('mounted', untrack(mounted) as State['mounted']);
  });

  store.useSyncedValues({
    get mounted() {
      return mounted();
    },
    get transitionStatus() {
      return transitionStatus();
    },
  } as Pick<Readonly<State>, 'mounted' | 'transitionStatus'>);

  return { forceUnmount, transitionStatus };
}

export function usePopupRootSync<
  State extends PopupStoreState<unknown> & {
    openMethod: InteractionType | null;
  },
>(
  store: Store<Readonly<State>, PopupStoreContext<never>, typeof popupStoreSelectors>,
  open: Accessor<boolean>,
) {
  createRenderEffect(open, (isOpen) => {
    if (!isOpen && store.state.openMethod !== null) {
      store.set('openMethod', null as State['openMethod']);
    }
  });

  void onCleanup(() => {
    if (store.state.openMethod !== null) {
      store.set('openMethod', null as State['openMethod']);
    }
  });
}
