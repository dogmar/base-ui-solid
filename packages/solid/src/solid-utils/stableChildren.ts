import { createMemo, getOwner, runWithOwner, untrack } from 'solid-js';
import type { Accessor, Owner } from 'solid-js';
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
 * Returns a stable accessor over `children`, used by `useRenderElement` to insert an element's
 * children.
 *
 * Solid resolves an array of function children inside one computation and re-invokes every one of
 * them when any one changes. A sibling that toggles (a focus guard, a conditional part) would then
 * re-create the others, or make array reconciliation re-insert their nodes and drop focus. This
 * helper:
 *
 * - evaluates the raw children lazily, on first read, under the owner where the
 *   helper was created so context providers resolve properly;
 * - reads the children getter in its own memo. It re-runs only for signals the getter reads
 *   synchronously: a bare reactive child such as `{label()}`, `{arg.payload ?? 'none'}` or
 *   `{open() ? <A /> : <B />}` compiles to a getter that reads the signal itself. Element and
 *   component children track nothing at this level (components run untracked, and JSX puts
 *   dynamic parts in their own computations), so they are created once;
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
          return untrack(() =>
            items.map((item) =>
              typeof item === 'function' ? createMemo(() => resolveDeep(item)) : () => item,
            ),
          );
        }),
      ) as Accessor<Array<() => unknown>>;
    }
    return itemAccessors().map((read) => read()) as unknown as JSX.Element;
  };
}

/**
 * A render callback can capture children during setup and forward them into a different
 * provider or conditional branch. Each insertion gets its own siblings and context.
 */
export function createForwardedChildren(
  readChildren: Accessor<JSX.Element>,
): Accessor<JSX.Element> {
  const consumers = new WeakMap<Owner, Accessor<Accessor<JSX.Element>>>();
  return () => {
    const insertion = getOwner();
    if (!insertion) {
      return readChildren();
    }
    let mounted = consumers.get(insertion);
    if (!mounted) {
      // The insertion computation reruns when a sibling changes. Its enclosing scope owns
      // the target. A lazy memo releases the children as soon as this insertion stops reading.
      // eslint-disable-next-line no-underscore-dangle -- Solid 2 exposes the enclosing scope on Owner._parent.
      mounted = runWithOwner(insertion._parent ?? insertion, () =>
        createMemo(() => createStableChildren(readChildren), { lazy: true }),
      )!;
      consumers.set(insertion, mounted);
    }
    return mounted()();
  };
}
