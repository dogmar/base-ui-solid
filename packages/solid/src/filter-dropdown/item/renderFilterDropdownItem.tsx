import { createMemo, flatten } from 'solid-js';
import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  CompositeListItemAttachedContext,
  useCompositeListItemAttached,
} from '../../internals/composite/list/CompositeListItemAttachedContext';
import type { CompositeListItemAttachment } from '../../internals/composite/list/CompositeListItemAttachedContext';

export interface FilterDropdownItemVisibility {
  /** Whether the query keeps the item, tracked. */
  visible: Accessor<boolean>;
  /** The same, read synchronously from the store, for setup and refs (PORTING.md rule 52). */
  isVisible: () => boolean;
}

/**
 * Renders a filterable item that outlives the query. The item is created once; visibility only
 * inserts its element into the list or removes it. A removed item keeps updating outside the
 * document, so the filter matches its current text, and it is detached from the composite list
 * until it returns.
 *
 * Solid-only: React reads a hidden item's text from its `children` without rendering them
 * (PORTING.md rule 57).
 *
 * @internal
 */
export function renderFilterDropdownItem(
  visibility: FilterDropdownItemVisibility,
  createItem: () => JSX.Element,
): JSX.Element {
  const parent = useCompositeListItemAttached();
  const attachment: CompositeListItemAttachment = {
    attached: () => parent.attached() && visibility.visible(),
    isAttached: () => parent.isAttached() && visibility.isVisible(),
  };

  // An eager memo resolves the item and stays subscribed to it, so the item isn't disposed while
  // the query leaves it out. The provider and `children()` resolve through lazy memos, which
  // release their nodes as soon as nothing reads them.
  const item = createMemo(() =>
    flatten(
      <CompositeListItemAttachedContext value={attachment}>
        {createItem()}
      </CompositeListItemAttachedContext>,
    ),
  );

  // A plain accessor rather than `<Show>`, which adds three memos per item. The insertion point
  // already tracks it, and the item itself doesn't depend on visibility.
  return (() => (visibility.visible() ? item() : undefined)) as unknown as JSX.Element;
}
