import { createMemo, createRenderEffect, untrack, type Accessor } from 'solid-js';
import { isElement } from '@floating-ui/utils/dom';
import { useBaseUIFloating } from '../../floating-ui-react/hooks/useFloating';
import { getEmptyRootContext } from '../../floating-ui-react/utils/getEmptyRootContext';
import type { FloatingRootContext } from '../../floating-ui-react';
import type { FloatingRootState } from '../../floating-ui-react/components/FloatingRootStore';
import {
  useAnchorPositioningWithHook,
  type UseAnchorPositioningParameters,
  type UseAnchorPositioningReturnValue,
} from '../../internals/legacyUseAnchorPositioning';

export type UseNavigationMenuAnchorPositioningParameters = Omit<
  UseAnchorPositioningParameters,
  'floatingRootContext'
> & {
  /**
   * The active trigger's root store. Unlike the shared hook, this may change
   * identity over time (the active trigger supplies its root store after the
   * positioner has already rendered), so it is an accessor here.
   */
  floatingRootContext: Accessor<FloatingRootContext | undefined>;
};

type FloatingRootStateKey = 'open' | 'domReferenceElement' | 'referenceElement' | 'floatingElement';

/**
 * Creates a reactive reader for a single key of the navigation menu's active
 * trigger root store. The store identity changes when the active trigger
 * changes; the inner subscription is re-created per store.
 *
 * @internal
 */
export function useFloatingRootContextState<Key extends FloatingRootStateKey>(
  floatingRootContext: Accessor<FloatingRootContext | undefined>,
  key: Key,
): Accessor<FloatingRootState[Key] | null> {
  const reader = createMemo(() => {
    const store = floatingRootContext();
    // `useState` creates a memo owned by this memo's computation, so it is
    // disposed and re-created whenever the active store changes.
    return store ? store.useState(key) : undefined;
  });
  return () => (reader()?.() as FloatingRootState[Key] | undefined) ?? null;
}

/**
 * Positioning path for the Navigation Menu, whose active trigger supplies its root store after the
 * positioner has already rendered.
 *
 * Solid port note: the React version re-runs its hooks with the new root context on every render.
 * Solid components run once, so this hook drives the position engine with a stable internal store
 * that is kept in sync with the active trigger's store, and mirrors the engine's floating context
 * back into the active store (interactions such as `safePolygon` read placement data from there).
 */
export function useNavigationMenuAnchorPositioning(
  params: UseNavigationMenuAnchorPositioningParameters,
): UseAnchorPositioningReturnValue {
  const activeContext = params.floatingRootContext;
  const engineStore = untrack(() => getEmptyRootContext());

  const open = useFloatingRootContextState(activeContext, 'open');
  const referenceElement = useFloatingRootContextState(activeContext, 'referenceElement');
  const floatingElement = useFloatingRootContextState(activeContext, 'floatingElement');

  // Keep the engine store in sync with the active trigger's store.
  createRenderEffect(
    () => ({
      open: open() ?? false,
      reference: referenceElement(),
      floating: floatingElement(),
    }),
    (current) => {
      engineStore.update({
        open: current.open,
        referenceElement: current.reference,
        domReferenceElement: isElement(current.reference) ? (current.reference as Element) : null,
        floatingElement: current.floating,
      });
    },
  );

  // Spreading `params` would read its getters once and lose reactivity, so
  // forward each property through a getter instead.
  const engineParams: UseAnchorPositioningParameters = {
    floatingRootContext: engineStore,
    get anchor() {
      return params.anchor;
    },
    get positionMethod() {
      return params.positionMethod;
    },
    get mounted() {
      return params.mounted;
    },
    get side() {
      return params.side;
    },
    get sideOffset() {
      return params.sideOffset;
    },
    get align() {
      return params.align;
    },
    get alignOffset() {
      return params.alignOffset;
    },
    get collisionBoundary() {
      return params.collisionBoundary;
    },
    get collisionPadding() {
      return params.collisionPadding;
    },
    get sticky() {
      return params.sticky;
    },
    get arrowPadding() {
      return params.arrowPadding;
    },
    get disableAnchorTracking() {
      return params.disableAnchorTracking;
    },
    get collisionAvoidance() {
      return params.collisionAvoidance;
    },
    get keepMounted() {
      return params.keepMounted;
    },
    get nodeId() {
      return params.nodeId;
    },
    get adaptiveOrigin() {
      return params.adaptiveOrigin;
    },
    get shift() {
      return params.shift;
    },
    get lazyFlip() {
      return params.lazyFlip;
    },
    get externalTree() {
      return params.externalTree;
    },
    get inline() {
      return params.inline;
    },
  };

  const positioning = useAnchorPositioningWithHook(
    engineParams,
    useBaseUIFloating as Parameters<typeof useAnchorPositioningWithHook>[1],
  );

  // The active trigger's hover interactions (safe polygon) read the floating
  // context (placement, elements) from their own store's `dataRef`. In React
  // this is written by `useFloating` re-running with the active store; mirror
  // it here whenever the active store changes.
  createRenderEffect(
    () => activeContext(),
    (store) => {
      if (store) {
        store.context.dataRef.current.floatingContext = positioning.context;
      }
    },
  );

  return positioning;
}
