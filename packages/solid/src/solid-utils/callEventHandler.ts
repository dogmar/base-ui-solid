import type { JSX } from '@solidjs/web';

/**
 * Calls a JSX event handler prop with `event`, in either shape Solid accepts:
 * a function, or a bound `[handler, data]` tuple (called as `handler(data, event)`).
 *
 * Use it where a hook forwards to a handler read off props it did not create
 * (for example the merged props a props getter receives), since those may hold
 * either shape.
 */
export function callEventHandler<T, E extends Event>(
  handler: JSX.EventHandlerUnion<T, E> | undefined,
  event: E,
): void {
  if (!handler) {
    return;
  }
  // Solid's handler types narrow `currentTarget` and `target`; at call time they
  // are whatever the live event carries, as when Solid itself dispatches it.
  const jsxEvent = event as Parameters<JSX.EventHandler<T, E>>[0];
  if (typeof handler === 'function') {
    handler(jsxEvent);
  } else {
    handler[0](handler[1], jsxEvent);
  }
}
