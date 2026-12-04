import type { Accessor } from 'solid-js';
import { createOptionalContext, useOptionalContext } from '../../../solid-utils/optionalContext';

export interface CompositeListItemAttachment {
  /** Whether the items are attached, tracked. */
  attached: Accessor<boolean>;
  /**
   * Whether the items are attached, read synchronously from the source state. Safe during setup
   * and in refs, where reading a store memo can rebuild the component (PORTING.md rule 52).
   */
  isAttached: () => boolean;
}

const ALWAYS_ATTACHED: CompositeListItemAttachment = {
  attached: () => true,
  isAttached: () => true,
};

/**
 * Whether the composite list items below are attached to their list. A detached item keeps its
 * element alive outside the document, so it must not register with the list: it has no index, so
 * it can't be highlighted, reached by keyboard navigation or matched by typeahead.
 *
 * Solid-only. A filterable menu or select keeps a filtered-out item alive so its rendered text
 * stays current for the query (PORTING.md rule 57). React unmounts the item instead.
 *
 * @internal
 */
export const CompositeListItemAttachedContext =
  createOptionalContext<CompositeListItemAttachment>();

/**
 * Whether composite list items in this scope are attached. Items outside any provider always are.
 */
export function useCompositeListItemAttached(): CompositeListItemAttachment {
  return useOptionalContext(CompositeListItemAttachedContext) ?? ALWAYS_ATTACHED;
}

const attachmentByElement = new WeakMap<Element, CompositeListItemAttachment>();

/** Records the attachment of a composite list item's element. */
export function setCompositeListItemAttachment(
  element: Element,
  attachment: CompositeListItemAttachment,
) {
  attachmentByElement.set(element, attachment);
}

/**
 * Whether the element is in the document and attached to its composite list. An element removed
 * or detached in this update is still published by the list until it flushes.
 */
export function isCompositeListItemListed(element: Element): boolean {
  return element.isConnected && (attachmentByElement.get(element)?.isAttached() ?? true);
}
