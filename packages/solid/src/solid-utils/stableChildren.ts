import { createMemo, getOwner, runWithOwner, type Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';

function resolveDeep(value: unknown): unknown {
  let resolved = value;
  while (typeof resolved === 'function' && !resolved.length) {
    resolved = (resolved as () => unknown)();
  }
  if (Array.isArray(resolved)) {
    return resolved.map(resolveDeep);
  }
  return resolved;
}

/**
 * Returns a stable accessor over `children` for use inside the reactive merged
 * props of `useRenderElement`.
 *
 * The merged-props memo re-evaluates whenever any element prop changes (state
 * data-attributes included). Reading `props.children` directly there would
 * re-create the entire child subtree on every such change. This helper:
 *
 * - evaluates the raw children in their own memo (created lazily, on first
 *   read, under the owner where the helper was created so context providers
 *   resolve properly). It re-runs only when the children expression itself
 *   reads a changed signal (e.g. `{arg.payload ?? 'none'}`), never on element
 *   prop changes, so the subtree is created once unless the expression changes;
 * - wraps each top-level child in its own memo, so a reactive child (e.g. a
 *   conditionally rendered Base UI part) only re-creates itself, leaving its
 *   siblings' DOM nodes untouched.
 */
export function createStableChildren(getChildren: () => JSX.Element): Accessor<JSX.Element> {
  const owner = getOwner();
  let itemAccessors: Accessor<Array<() => unknown>> | null = null;

  return () => {
    if (itemAccessors === null) {
      itemAccessors = runWithOwner(owner, () =>
        createMemo(() => {
          const raw = getChildren();
          const items = Array.isArray(raw) ? raw : [raw];
          return items.map((item) =>
            typeof item === 'function' ? createMemo(() => resolveDeep(item)) : () => item,
          );
        }),
      ) as Accessor<Array<() => unknown>>;
    }
    return itemAccessors().map((read) => read()) as unknown as JSX.Element;
  };
}
