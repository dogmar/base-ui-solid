import { createMemo, createRenderEffect, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';

function resolveDeep(value: unknown): unknown {
  let resolved = value;
  while (typeof resolved === 'function' && !(resolved as () => unknown).length) {
    resolved = (resolved as () => unknown)();
  }
  if (Array.isArray(resolved)) {
    return resolved.map(resolveDeep);
  }
  return resolved;
}

function wrapItem(item: unknown): () => unknown {
  if (typeof item === 'function' && !(item as () => unknown).length) {
    const value = createMemo(() => resolveDeep(item));
    // A permanent observer of the isolating memo so it (and the lazy
    // `children()`/flatten memos it reads) is never auto-disposed for being
    // unobserved, which would re-create the resolved subtree on the next read.
    createRenderEffect(value, () => {});
    return value;
  }
  if (Array.isArray(item)) {
    const nested = item.map(wrapItem);
    return () => nested.map((read) => read());
  }
  return () => item;
}

/**
 * Isolates each child (recursively through arrays) in its own memo, so a
 * reactive child only re-creates itself.
 *
 * The children getter is tracked so a bare condition can mount and unmount; reactivity inside
 * each child is preserved through its per-child memo. `useRenderElement` creates its element
 * once inside a memo, so parts and providers no longer need this. It remains around
 * `IsolatedFloatingPortalLite`'s portalled children, where the lazy evaluation makes a part
 * rendered outside its required context report the error through the reactive system instead of
 * throwing out of the caller's `render`.
 */
export function IsolateChildren(props: { children: JSX.Element }): JSX.Element {
  const items = createMemo(() => {
    const raw = props.children as unknown;
    const list = Array.isArray(raw) ? raw : [raw];
    return untrack(() => list.map(wrapItem));
  });
  return (() => items().map((read) => read())) as unknown as JSX.Element;
}
