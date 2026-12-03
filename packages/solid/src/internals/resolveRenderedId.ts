import { createRenderEffect, createSignal, onCleanup } from 'solid-js';

interface ResolveRenderedIdProps {
  id?: string | undefined;
  render?: unknown;
}

/**
 * Resolves an element's id using the same precedence as `useRenderElement`.
 * Returns `''` when the element renders with an explicitly empty id, which consumers must treat
 * as "no id" rather than falling back to the generated one, so ARIA relationships never reference
 * an id no element carries.
 *
 * Solid port note: the React version also inspects a `render` element's props
 * (`React.isValidElement`); Solid's element-form `render` is a real DOM element whose attributes
 * cannot be introspected ahead of render, so only the component's own `id` prop participates
 * (PORTING.md rule 26). The live element's id still wins at runtime through the stores'
 * `popupId` selector, which prefers `popupElement.id`.
 */
export function resolveRenderedId(props: ResolveRenderedIdProps, fallbackId: string | undefined) {
  return props.id ?? fallbackId;
}

/**
 * Resolves the element's id and returns a ref that publishes it to the owner while mounted.
 * A generated fallback is never published as an override, so removing an explicit id lets the
 * element return to the generated one.
 *
 * Solid port note: reactive — `props` is the component's reactive props object and the returned
 * `id` is an accessor. The ref callback stays identity-stable and reads the registered id lazily.
 */
export function useRenderedId(
  props: ResolveRenderedIdProps,
  defaultId: () => string | undefined,
  setId: ((id: string | undefined) => void) | undefined,
) {
  const id = () => resolveRenderedId(props, defaultId());
  const registeredId = () => {
    const resolved = id();
    return resolved === defaultId() ? undefined : resolved;
  };

  const [attached, setAttached] = createSignal(false);
  createRenderEffect(
    () => ({ attached: attached(), id: registeredId() }),
    (current) => {
      if (current.attached) {
        setId?.(current.id);
      }
    },
  );
  void onCleanup(() => setId?.(undefined));
  const ref = (element: HTMLElement | null) => {
    setAttached(element !== null);
    if (!element) {
      setId?.(undefined);
    }
  };

  return [id, ref] as const;
}
