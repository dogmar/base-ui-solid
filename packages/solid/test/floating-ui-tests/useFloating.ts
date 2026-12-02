import { createSignal, untrack } from 'solid-js';
import { isElement } from '@floating-ui/utils/dom';
import { useBaseUIFloating } from '../../src/utils/popups/positioning/useFloating';
import { useFloatingRootStore } from '../../src/utils/popups/floating-root/useFloatingRootStore';
import type { FloatingRootStore } from '../../src/utils/popups/floating-root/FloatingRootStore';
import type {
  NarrowedElement,
  ReferenceType,
  UseFloatingOptions,
  UseFloatingReturn,
} from '../../src/utils/popups/types';

/**
 * Floating UI's public `useFloating`: `refs.setReference` and `refs.setFloating` also register the
 * elements in the root store. Base UI components hand their elements to the store directly, so
 * only the ported Floating UI tests use this.
 *
 * Solid port note: `options` should be a reactive object (use getters for reactive values).
 */
export function useFloating(
  options: UseFloatingOptions & {
    nodeId?: string | undefined;
    elements?:
      | {
          reference?: ReferenceType | null | undefined;
          floating?: HTMLElement | null | undefined;
        }
      | undefined;
  } = {},
): UseFloatingReturn {
  const internalStore = useFloatingRootStore({
    get open() {
      return options.open;
    },
    onOpenChange: (open, eventDetails) => options.onOpenChange?.(open, eventDetails),
    get nodeId() {
      return options.nodeId;
    },
    elements: {
      get anchor() {
        return options.elements?.reference as Element | null | undefined;
      },
      get positionerElement() {
        return options.elements?.floating;
      },
    },
  });
  // The ported Floating UI tests only pass stores created by `useFloatingRootStore`.
  const store =
    (untrack(() => options.rootStore) as FloatingRootStore | undefined) || internalStore;
  const anchorElement = store.useState('anchorElement');

  const [localDomReference, setLocalDomReference] = createSignal<
    NarrowedElement<ReferenceType> | null | undefined
  >(undefined, { ownedWrite: true });
  const [localFloatingElement, setLocalFloatingElement] = createSignal<
    HTMLElement | null | undefined
  >(undefined, { ownedWrite: true });

  store.useSyncedValue('anchorElement', () => {
    const local = localDomReference();
    if (local === undefined) {
      return anchorElement();
    }
    return isElement(local) ? (local as Element) : null;
  });
  store.useSyncedValue('positionerElement', () => {
    const local = localFloatingElement();
    return local === undefined ? store.state.positionerElement : local;
  });

  const floating = useBaseUIFloating({
    get open() {
      return options.open;
    },
    get placement() {
      return options.placement;
    },
    get middleware() {
      return options.middleware;
    },
    get strategy() {
      return options.strategy;
    },
    get whileElementsMounted() {
      return options.whileElementsMounted;
    },
    rootStore: store,
  });
  const baseRefs = floating.refs;

  const setReference = (node: ReferenceType | null) => {
    if (isElement(node) || node === null) {
      baseRefs.domReference.current = node as NarrowedElement<ReferenceType> | null;
      setLocalDomReference(node as NarrowedElement<ReferenceType> | null);
    }

    // Backwards-compatibility for passing a virtual element to `reference`
    // after it has set the DOM reference.
    if (
      isElement(baseRefs.reference.current) ||
      baseRefs.reference.current === null ||
      // Don't allow setting virtual elements using the old technique back to
      // `null` to support `anchorOverride` + an unstable `reference`
      // callback ref.
      (node !== null && !isElement(node))
    ) {
      baseRefs.setReference(node);
    }
  };

  const setFloating = (node: HTMLElement | null) => {
    setLocalFloatingElement(node);
    baseRefs.setFloating(node);
  };

  const refs = { ...baseRefs, setReference, setFloating };
  const context = { ...floating.context, refs };

  return { ...floating, refs, context };
}
