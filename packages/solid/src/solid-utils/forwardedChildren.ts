import { children, createMemo, getOwner, runWithOwner } from 'solid-js';
import type { Accessor, Owner } from 'solid-js';
import type { JSX } from '@solidjs/web';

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
        createMemo(() => children(readChildren) as Accessor<JSX.Element>, { lazy: true }),
      )!;
      consumers.set(insertion, mounted);
    }
    return mounted()();
  };
}
