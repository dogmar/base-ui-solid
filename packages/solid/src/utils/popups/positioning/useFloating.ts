import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  flush,
  onCleanup,
  untrack,
} from 'solid-js';
import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { computePosition } from '@floating-ui/dom';
import type { ComputePositionConfig, VirtualElement } from '@floating-ui/dom';
import { isElement } from '@floating-ui/utils/dom';
import { createRef } from '../../../solid-utils/refs';
import type {
  PopupPositioningContext,
  PopupInteractionStore,
  NarrowedElement,
  ReferenceType,
  UseFloatingOptions,
  UseFloatingReturn,
  UsePositionFloatingReturn,
} from '../types';

/**
 * Provides data to position a floating element and context to add interactions.
 * The caller supplies the root store, which owns the reference and floating elements.
 *
 * Solid port notes: `options` should be a reactive object (use getters for
 * reactive values); reactive return values are accessors.
 * @see https://floating-ui.com/docs/useFloating
 */
export function useBaseUIFloating(
  options: UseFloatingOptions & { rootStore: PopupInteractionStore },
): UseFloatingReturn {
  const store = untrack(() => options.rootStore);

  const anchor = store.useState('anchor');
  const positionerElement = store.useState('positionerElement');
  const anchorElement = store.useState('anchorElement');
  const open = store.useState('open');
  const defaultPopupId = store.useState('defaultPopupId');

  const [positionerAnchor, setPositionerAnchor] = createSignal<ReferenceType | null>(null, {
    ownedWrite: true,
  });

  const domReferenceRef = createRef<NarrowedElement<ReferenceType>>();

  const tree = store.useState('popupTree');

  const position = usePosition(options, {
    reference: () => positionerAnchor() ?? anchor(),
    floating: positionerElement,
  });

  const setPositionReference = (node: ReferenceType | null) => {
    const computedPositionReference = isElement(node)
      ? ({
          getBoundingClientRect: () => node.getBoundingClientRect(),
          getClientRects: () => node.getClientRects(),
          contextElement: node,
        } satisfies VirtualElement)
      : node;
    // Keep the Positioner's anchor in state when the store also has an anchor, so the store's
    // doesn't replace it on future renders.
    setPositionerAnchor(computedPositionReference);
    position.refs.setReference(computedPositionReference);
  };

  const refs: UseFloatingReturn['refs'] = {
    reference: position.refs.reference,
    floating: position.refs.floating,
    setReference: position.refs.setReference,
    setFloating: position.refs.setFloating,
    setPositionReference,
    domReference: domReferenceRef,
  };

  const elements: UseFloatingReturn['elements'] = {
    reference: position.elements.reference,
    floating: position.elements.floating,
    domReference: anchorElement as Accessor<NarrowedElement<ReferenceType> | null>,
  };

  const context: PopupPositioningContext = {
    x: position.x,
    y: position.y,
    placement: position.placement,
    strategy: position.strategy,
    middlewareData: position.middlewareData,
    isPositioned: position.isPositioned,
    update: position.update,
    floatingStyles: position.floatingStyles,
    open,
    defaultPopupId,
    refs,
    elements,
    rootStore: store,
  };

  createRenderEffect(
    () => anchorElement(),
    (element) => {
      if (element) {
        domReferenceRef.current = element as NarrowedElement<ReferenceType> | null;
      }
    },
  );

  const popupNodeId = store.useState('popupNodeId');
  createRenderEffect(
    () => ({ tree: tree(), nodeId: popupNodeId() }),
    (current) => {
      store.context.positioning = context;

      const node = current.tree?.getNode(current.nodeId);
      if (node) {
        node.context = context;
      }
      return () => {
        if (node?.context === context) {
          node.context = undefined;
        }
      };
    },
  );

  // Solid port note: React leaves the last positioning context on the store. Here the context's
  // accessors keep this disposed owner's reactive graph alive, and with it the popup's elements and
  // items, so the Positioner that published it takes it back when it unmounts.
  void onCleanup(() => {
    if (store.context.positioning === context) {
      store.context.positioning = undefined;
    }
  });

  return {
    x: position.x,
    y: position.y,
    placement: position.placement,
    strategy: position.strategy,
    middlewareData: position.middlewareData,
    isPositioned: position.isPositioned,
    update: position.update,
    floatingStyles: position.floatingStyles,
    context,
    refs,
    elements,
  } as UseFloatingReturn;
}

interface PositionState {
  x: number;
  y: number;
  placement: NonNullable<UseFloatingOptions['placement']>;
  strategy: NonNullable<UseFloatingOptions['strategy']>;
  middlewareData: Record<string, any>;
  isPositioned: boolean;
}

/**
 * Reactive positioning engine built directly on `@floating-ui/dom`'s
 * `computePosition`. Solid re-implementation of `useFloating` from
 * `@floating-ui/react-dom`.
 *
 * `options` should be a reactive object; `elements` are accessors for the
 * externally-owned reference and floating elements (they take precedence over
 * elements passed to `refs.setReference`/`refs.setFloating`).
 */
function usePosition(
  options: UseFloatingOptions,
  externalElements: {
    reference: Accessor<ReferenceType | null>;
    floating: Accessor<HTMLElement | null>;
  },
): UsePositionFloatingReturn {
  const placementOption = () => options.placement ?? 'bottom';
  const strategyOption = () => options.strategy ?? 'absolute';
  const transformOption = () => options.transform ?? true;

  const [data, setData] = createSignal<PositionState>(
    {
      x: 0,
      y: 0,
      strategy: untrack(strategyOption),
      placement: untrack(placementOption),
      middlewareData: {},
      isPositioned: false,
    },
    { ownedWrite: true },
  );

  const latestMiddleware = createMemo(() => options.middleware ?? [], { equals: deepEqual });

  const [internalReference, setInternalReference] = createSignal<ReferenceType | null>(null, {
    ownedWrite: true,
  });
  const [internalFloating, setInternalFloating] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  });

  const referenceEl = () => externalElements.reference() || internalReference();
  const floatingEl = () => externalElements.floating() || internalFloating();

  const referenceRef = createRef<ReferenceType>();
  const floatingRef = createRef<HTMLElement>();

  let isMounted = true;
  void onCleanup(() => {
    isMounted = false;
  });

  const setReference = (node: ReferenceType | null) => {
    if (node !== referenceRef.current) {
      referenceRef.current = node;
      setInternalReference(node);
    }
  };

  const setFloating = (node: HTMLElement | null) => {
    if (node !== floatingRef.current) {
      floatingRef.current = node;
      setInternalFloating(node);
    }
  };

  const update = () => {
    if (!referenceRef.current || !floatingRef.current) {
      return;
    }

    const config: ComputePositionConfig = {
      placement: untrack(placementOption),
      strategy: untrack(strategyOption),
      middleware: untrack(latestMiddleware),
    };

    const platformOption = untrack(() => options.platform);
    if (platformOption) {
      config.platform = platformOption;
    }

    computePosition(referenceRef.current, floatingRef.current, config).then((positionData) => {
      const fullData: PositionState = {
        ...positionData,
        // The floating element's position may be recomputed while it's closed
        // but still mounted (such as when transitioning out). To ensure
        // `isPositioned` will be `false` initially on the next open, avoid
        // setting it to `true` when `open === false` (must be specified).
        isPositioned: untrack(() => options.open) !== false,
      };
      if (isMounted && !deepEqual(untrack(data), fullData)) {
        setData(fullData);
        flush();
      }
    });
  };

  createEffect(
    () => options.open,
    (openOption) => {
      if (openOption === false && untrack(data).isPositioned) {
        setData((d) => ({ ...d, isPositioned: false }));
      }
    },
  );

  // Mirrors the React effect's dependency array: the apply phase only re-runs
  // when one of these values actually changes (`Object.is` per entry), so
  // `whileElementsMounted` is not detached/re-attached spuriously.
  const mountDeps = createMemo(
    () => ({
      reference: referenceEl(),
      floating: floatingEl(),
      // Dependencies of `update` — mirror the React `useCallback` deps so the
      // elements are re-measured (and `autoUpdate` re-attached) when they
      // change.
      placement: placementOption(),
      strategy: strategyOption(),
      middleware: latestMiddleware(),
      whileElementsMounted: options.whileElementsMounted,
    }),
    {
      equals: (a, b) =>
        a.reference === b.reference &&
        a.floating === b.floating &&
        a.placement === b.placement &&
        a.strategy === b.strategy &&
        a.middleware === b.middleware &&
        a.whileElementsMounted === b.whileElementsMounted,
    },
  );

  createEffect(
    () => mountDeps(),
    ({ reference, floating, whileElementsMounted }) => {
      if (reference) {
        referenceRef.current = reference;
      }
      if (floating) {
        floatingRef.current = floating;
      }
      if (reference && floating) {
        if (whileElementsMounted) {
          return whileElementsMounted(reference, floating, update);
        }
        update();
      }
      return undefined;
    },
  );

  const floatingStyles = createMemo<JSX.CSSProperties>(() => {
    const initialStyles: JSX.CSSProperties = {
      position: strategyOption(),
      left: '0',
      top: '0',
    };
    const floating = floatingEl();
    if (!floating) {
      return initialStyles;
    }
    const positionData = data();
    const x = roundByDPR(floating, positionData.x);
    const y = roundByDPR(floating, positionData.y);

    if (transformOption()) {
      return {
        ...initialStyles,
        transform: `translate(${x}px, ${y}px)`,
        ...(getDPR(floating) >= 1.5 && { 'will-change': 'transform' }),
      };
    }

    return {
      position: strategyOption(),
      left: `${x}px`,
      top: `${y}px`,
    };
  });

  return {
    x: () => data().x,
    y: () => data().y,
    placement: () => data().placement,
    strategy: () => data().strategy,
    middlewareData: () => data().middlewareData,
    isPositioned: () => data().isPositioned,
    update,
    floatingStyles,
    refs: {
      reference: referenceRef,
      floating: floatingRef,
      setReference,
      setFloating,
    },
    elements: {
      reference: referenceEl,
      floating: floatingEl,
    },
  };
}

function getDPR(element: Element): number {
  if (typeof window === 'undefined') {
    return 1;
  }
  const win = element.ownerDocument.defaultView || window;
  return win.devicePixelRatio || 1;
}

function roundByDPR(element: Element, value: number) {
  const dpr = getDPR(element);
  return Math.round(value * dpr) / dpr;
}

// Fork of `fast-deep-equal` that only does the comparisons we need and compares
// functions
function deepEqual(a: any, b: any): boolean {
  if (a === b) {
    return true;
  }

  if (typeof a !== typeof b) {
    return false;
  }

  if (typeof a === 'function' && a.toString() === b.toString()) {
    return true;
  }

  let length: number;
  let i: number;
  let keys: string[];

  if (a && b && typeof a === 'object') {
    if (Array.isArray(a)) {
      length = a.length;
      if (length !== b.length) {
        return false;
      }
      for (i = length - 1; i >= 0; i -= 1) {
        if (!deepEqual(a[i], b[i])) {
          return false;
        }
      }
      return true;
    }

    keys = Object.keys(a);
    length = keys.length;
    if (length !== Object.keys(b).length) {
      return false;
    }

    for (i = length - 1; i >= 0; i -= 1) {
      if (!{}.hasOwnProperty.call(b, keys[i])) {
        return false;
      }
    }

    for (i = length - 1; i >= 0; i -= 1) {
      const key = keys[i];
      if (!deepEqual(a[key], b[key])) {
        return false;
      }
    }

    return true;
  }

  // eslint-disable-next-line no-self-compare
  return a !== a && b !== b;
}
