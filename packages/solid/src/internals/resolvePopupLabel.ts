interface PopupLabelProps {
  'aria-label'?: string | undefined;
  'aria-labelledby'?: string | undefined;
  render?: unknown;
}

/**
 * Resolves a popup's `aria-labelledby`, falling back to the active trigger when the consumer set
 * no label of their own.
 *
 * Solid port note: the React version also inspects a `render` element's props; Solid's
 * element-form `render` is a real DOM element that cannot be introspected ahead of render
 * (PORTING.md rule 26), so only the component's own props participate.
 */
export function resolvePopupLabel(
  props: PopupLabelProps,
  activeTriggerElement: Element | null,
  activeTriggerId: string | null,
) {
  const ariaLabel = props['aria-label'];
  let ariaLabelledBy = props['aria-labelledby'];

  if (ariaLabelledBy == null && !ariaLabel) {
    // Prefer the element's live id: a `render` element's own id wins over the registered one.
    ariaLabelledBy = activeTriggerElement
      ? activeTriggerElement.id || undefined
      : activeTriggerId || undefined;
  }

  return ariaLabelledBy;
}
