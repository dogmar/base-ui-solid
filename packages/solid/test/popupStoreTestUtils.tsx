import { createRenderEffect, createSignal, onCleanup } from 'solid-js';
import { vi } from 'vitest';
import { Store } from '../src/solid-utils/store';
import { createRef } from '../src/solid-utils/refs';
import {
  createInitialPopupStoreState,
  createPopupStoreContext,
  popupStoreSelectors,
} from '../src/utils/popups/store';
import type {
  PopupStoreContext,
  PopupStoreSelectors,
  PopupStoreState,
} from '../src/utils/popups/store';
import {
  useTriggerDataForwarding,
  useTriggerRegistration,
} from '../src/utils/popups/popupStoreUtils';
import { useFloatingRootStore } from '../src/utils/popups/floating-root/useFloatingRootStore';
import type { BaseUIChangeEventDetails } from '../src/internals/createBaseUIEventDetails';

export type TestPopupStore = Store<
  PopupStoreState<unknown>,
  PopupStoreContext<unknown>,
  PopupStoreSelectors
> & {
  setOpen: (open: boolean, eventDetails: BaseUIChangeEventDetails<string>) => void;
};

/**
 * Creates a bare popup store whose `setOpen` only writes `open`.
 */
export function createTestPopupStore() {
  const store = new Store<
    PopupStoreState<unknown>,
    PopupStoreContext<unknown>,
    PopupStoreSelectors
  >(
    createInitialPopupStoreState(),
    createPopupStoreContext(),
    popupStoreSelectors,
  ) as TestPopupStore;

  store.setOpen = vi.fn((open) => {
    store.set('open', open);
  });

  return store;
}

/**
 * Registers `element` as a trigger of `store`.
 */
export function TestTrigger(props: {
  id: string;
  store: Store<PopupStoreState<unknown>, PopupStoreContext<unknown>, PopupStoreSelectors>;
  element: HTMLElement;
  repeat?: number;
}) {
  const register = useTriggerRegistration(() => props.id, props.store);

  // `register` is stable, so the caller owns migration by keying this effect on store/id.
  createRenderEffect(
    () => ({ id: props.id, element: props.element, repeat: props.repeat ?? 1 }),
    (current) => {
      for (let i = 0; i < current.repeat; i += 1) {
        register(current.element);
      }
      return () => {
        register(null);
      };
    },
  );

  return null;
}

/**
 * Registers `element` as a trigger of `store` and forwards `payload` while it is active.
 */
export function TestForwardedTrigger(props: {
  id: string;
  store: Store<PopupStoreState<unknown>, PopupStoreContext<unknown>, PopupStoreSelectors>;
  element: HTMLElement;
  payload?: unknown;
}) {
  const elementRef = createRef<Element>();
  const { registerTrigger } = useTriggerDataForwarding(
    () => props.id,
    elementRef,
    props.store,
    {
      get payload() {
        return props.payload;
      },
    },
  );

  createRenderEffect(
    () => props.element,
    (element) => {
      elementRef.current = element;
      registerTrigger(element);
    },
  );
  void onCleanup(() => {
    registerTrigger(null);
    elementRef.current = null;
  });

  return null;
}

/**
 * A `useFloating`-shaped harness over `useFloatingRootStore` for interaction hook tests:
 * `refs.setReference`/`refs.setFloating` write the anchor and positioner elements into the store.
 */
export function useTestInteractionStore(options: {
  open?: boolean;
  onOpenChange?: (open: boolean, eventDetails: BaseUIChangeEventDetails<string>) => void;
}) {
  const [anchor, setAnchor] = createSignal<Element | null>(null, { ownedWrite: true });
  const [positioner, setPositioner] = createSignal<HTMLElement | null>(null, { ownedWrite: true });

  const store = useFloatingRootStore({
    get open() {
      return options.open ?? false;
    },
    onOpenChange: (open, eventDetails) => options.onOpenChange?.(open, eventDetails),
    elements: {
      get anchor() {
        return anchor();
      },
      get positionerElement() {
        return positioner();
      },
    },
  });

  return {
    store,
    refs: {
      setReference: (node: Element | null) => setAnchor(node),
      setFloating: (node: HTMLElement | null) => setPositioner(node),
    },
  };
}
