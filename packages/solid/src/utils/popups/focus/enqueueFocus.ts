import { NOOP } from '../../../base-utils/empty';
import type { FocusableElement } from './tabbable';

interface Options {
  preventScroll?: boolean | undefined;
  sync?: boolean | undefined;
  // Called when the frame runs to decide whether focus should still be applied.
  shouldFocus?: (() => boolean) | undefined;
}

interface FocusRequest {
  target: FocusableElement | null;
}

let rafId = 0;
let queuedRequest: FocusRequest | null = null;

/**
 * Solid port note: the returned cancel function shares a scope with the queued callback, so callers
 * that keep it would keep the element alive. React holds it the same way, but in Solid a detached
 * element reaches its whole subtree's listeners and reactive graph, such as every item of a closed
 * menu. The element is therefore read through a request that is emptied once the frame runs, is
 * cancelled, or is superseded by the next request.
 */
export function enqueueFocus(el: FocusableElement | null, options: Options = {}) {
  const { preventScroll = false, sync = false, shouldFocus } = options;

  cancelAnimationFrame(rafId);
  if (queuedRequest) {
    queuedRequest.target = null;
    queuedRequest = null;
  }

  const request: FocusRequest = { target: el };

  function exec() {
    const target = request.target;
    request.target = null;
    if (queuedRequest === request) {
      queuedRequest = null;
    }
    if (shouldFocus && !shouldFocus()) {
      return;
    }
    target?.focus({ preventScroll });
  }

  if (sync) {
    exec();
    return NOOP;
  }

  const currentRafId = requestAnimationFrame(exec);
  rafId = currentRafId;
  queuedRequest = request;
  return () => {
    if (rafId === currentRafId) {
      cancelAnimationFrame(currentRafId);
      rafId = 0;
      request.target = null;
      queuedRequest = null;
    }
  };
}
