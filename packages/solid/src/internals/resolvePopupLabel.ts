interface PopupLabelProps {
  'aria-label'?: unknown;
  'aria-labelledby'?: unknown;
  render?: unknown;
}

/**
 * Resolves a popup's `aria-labelledby`, falling back to the active trigger when the consumer set
 * no label of their own.
 *
 * Solid port note: the React version also inspects a `render` element's props; Solid's
 * element-form `render` is a real DOM element that cannot be introspected ahead of render
 * (PORTING.md rule 26), so only the component's own props participate. Solid JSX also allows
 * attribute-removal sentinels in `aria-*` props; a non-string value counts as "no label set here"
 * for the fallback decision while the element still renders the consumer's value.
 */
export function resolvePopupLabel(
  props: PopupLabelProps,
  activeTriggerElement: Element | null,
  activeTriggerId: string | null,
) {
  const rawAriaLabel = props['aria-label'];
  const ariaLabel = typeof rawAriaLabel === 'string' ? rawAriaLabel : undefined;
  const rawAriaLabelledBy = props['aria-labelledby'];
  let ariaLabelledBy =
    typeof rawAriaLabelledBy === 'string' ? rawAriaLabelledBy : undefined;

  if (rawAriaLabelledBy == null && !ariaLabel) {
    // Prefer the element's live id: a `render` element's own id wins over the registered one.
    ariaLabelledBy = activeTriggerElement
      ? activeTriggerElement.id || undefined
      : activeTriggerId || undefined;
  }

  return ariaLabelledBy;
}
