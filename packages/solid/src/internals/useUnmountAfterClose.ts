import { createEffect, createRenderEffect, createSignal, flush, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';
import type { RefObject } from '../solid-utils/refs';
import { useTransitionStatus } from './useTransitionStatus';
import { useOpenChangeComplete } from './useOpenChangeComplete';

export interface UseUnmountAfterCloseParameters {
  /**
   * Whether the popup is open. Reactive; use a getter.
   */
  open: boolean;
  /**
   * Ref to the element whose closing animations are awaited before unmounting.
   */
  ref: RefObject<HTMLElement>;
  /**
   * Whether the current close cycle asked to keep the popup mounted until the `unmount` action
   * is called. Ignored while `open`. Reactive; use a getter.
   */
  preventUnmountOnClose: boolean;
  /**
   * Writes `preventUnmountOnClose`. Opening starts a new close cycle, so the hook clears it
   * whenever `open` becomes `true`.
   */
  setPreventUnmountOnClose: (preventUnmountOnClose: boolean) => void;
  /**
   * Subscribes to updates that can attach the element behind `ref`, and returns the unsubscribe
   * function. A popup that closes before its element attaches waits for it, then for its closing
   * animations.
   */
  subscribeToAttach?: ((listener: () => void) => () => void) | undefined;
  /**
   * Runs once per unmount, whether it completed automatically or through `forceUnmount`.
   */
  onUnmount: () => void;
  /**
   * Whether a popup that mounts already open should still play its enter transition.
   * See `useTransitionStatus`.
   */
  animateInitialOpen?: boolean | undefined;
}

export interface UseUnmountAfterCloseReturnValue {
  mounted: Accessor<boolean>;
  transitionStatus: ReturnType<typeof useTransitionStatus>['transitionStatus'];
  preventUnmountingOnClose: Accessor<boolean>;
  forceUnmount: () => void;
}

/**
 * Keeps a popup mounted through its closing animation and unmounts it once the animation
 * finishes, unless the close cycle opted out through `preventUnmountOnClose`.
 * Store-agnostic: hosts sync `mounted` and `transitionStatus` wherever they need them.
 *
 * Solid port note: `parameters` should be a reactive object (use getters for `open` and
 * `preventUnmountOnClose`).
 *
 * @returns `forceUnmount` unmounts the popup immediately. It is a no-op once the popup is already
 *   unmounted, so calling it after the automatic unmount doesn't repeat the completion callback,
 *   and a call while the popup is open only takes effect if a close lands in the same flush.
 */
export function useUnmountAfterClose(
  parameters: UseUnmountAfterCloseParameters,
): UseUnmountAfterCloseReturnValue {
  const open = () => parameters.open;

  const { mounted, setMounted, transitionStatus } = useTransitionStatus(
    open,
    false,
    false,
    untrack(() => parameters.animateInitialOpen) ?? false,
  );

  // Opening starts a new close cycle. Derived so the close-completion hook below reads the value
  // on the same pass, and the stored value is cleared so it doesn't leak into the next close.
  const preventUnmountingOnClose = () => (open() ? false : parameters.preventUnmountOnClose);
  createRenderEffect(
    () => open(),
    (isOpen) => {
      if (isOpen) {
        parameters.setPreventUnmountOnClose(false);
      }
    },
  );

  // Mirrors `mounted` synchronously so repeated `forceUnmount()` calls in one flush complete
  // closing once.
  const mountedRef = { current: untrack(mounted) };
  createRenderEffect(
    () => mounted(),
    (value) => {
      mountedRef.current = value;
    },
  );

  const unmount = () => {
    mountedRef.current = false;
    setMounted(false);
    parameters.onUnmount();
  };

  const forceUnmount = () => {
    if (!mountedRef.current) {
      return;
    }
    if (untrack(open)) {
      // A close batched with this call (`close(); unmount()`) may not have reached the rendered
      // `open` yet. Decide once pending updates flush: unmount if the popup closed, otherwise
      // drop the call rather than run the host's unmount cleanup against a live popup.
      flush();
      if (untrack(open) || !mountedRef.current) {
        return;
      }
    }
    unmount();
  };

  const waitsForClose = () => mounted() && !open() && !preventUnmountingOnClose();

  // The portal renders the popup a few commits after it mounts. A close within that window starts
  // waiting before the element exists, so the wait restarts once it attaches.
  const [attachCount, setAttachCount] = createSignal(0, { ownedWrite: true });
  createEffect(
    () => ({ waits: waitsForClose(), subscribeToAttach: parameters.subscribeToAttach }),
    (current) => {
      if (!current.waits || parameters.ref.current != null || !current.subscribeToAttach) {
        return undefined;
      }
      const unsubscribe = current.subscribeToAttach(() => {
        if (parameters.ref.current != null) {
          unsubscribe();
          setAttachCount((count) => count + 1);
        }
      });
      return unsubscribe;
    },
  );

  useOpenChangeComplete({
    get enabled() {
      return waitsForClose();
    },
    get open() {
      return open();
    },
    ref: parameters.ref,
    get restartKey() {
      return attachCount();
    },
    onComplete() {
      if (!untrack(open)) {
        forceUnmount();
      }
    },
  });

  return { mounted, transitionStatus, preventUnmountingOnClose, forceUnmount };
}
