interface ResolveRenderedAriaLabelProps {
  // Solid's JSX types allow non-string attribute values (`RemoveAttribute`).
  'aria-label'?: unknown;
  render?: unknown;
}

/**
 * Resolves an element's `aria-label` using the same precedence as `useRenderElement`, where a
 * render element's own props win over the component's. Render callbacks are opaque and are
 * expected to keep the `aria-labelledby` passed to them in sync with any `aria-label` they add.
 *
 * Solid port note: the React version also inspects a `render` element's props
 * (`React.isValidElement`); Solid's element-form `render` is a real DOM element whose attributes
 * cannot be introspected ahead of render, so only the component's own `aria-label` prop
 * participates (PORTING.md rule 26). Read it inside a reactive scope to track prop changes.
 *
 * @internal
 */
export function resolveRenderedAriaLabel(props: ResolveRenderedAriaLabelProps): string | undefined {
  const ariaLabel = props['aria-label'];
  return typeof ariaLabel === 'string' ? ariaLabel : undefined;
}
