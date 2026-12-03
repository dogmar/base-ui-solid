import type { Accessor } from 'solid-js';
import { useCompositeRootContext } from '../root/CompositeRootContext';
import { useCompositeListItem } from '../list/useCompositeListItem';
import type { UseCompositeListItemParameters } from '../list/useCompositeListItem';
import type { HTMLProps } from '../../types';
import { createRef, useMergedRefs } from '../../../solid-utils/refs';
import type { RefCallback } from '../../../solid-utils/refs';

export interface UseCompositeItemParameters<Metadata> extends Pick<
  UseCompositeListItemParameters<Metadata>,
  'metadata'
> {}

export function useCompositeItem<Metadata>(params: UseCompositeItemParameters<Metadata> = {}) {
  const { elementsRef, highlightItemOnHover, highlightedIndex, onHighlightedIndexChange } =
    useCompositeRootContext();
  const { ref, index } = useCompositeListItem(params);

  const isHighlighted: Accessor<boolean> = () => highlightedIndex() === index();

  const itemRef = createRef<HTMLElement>();
  const mergedRef = useMergedRefs<HTMLElement>(ref, itemRef);

  const compositeProps: HTMLProps = {
    get tabindex() {
      return isHighlighted() ? 0 : -1;
    },
    onFocus() {
      // A mount effect can focus the item after the list publishes its DOM order
      // but before the assigned index signal is visible to event handlers.
      const currentIndex = index();
      onHighlightedIndexChange(
        currentIndex < 0 ? elementsRef.current.indexOf(itemRef.current) : currentIndex,
      );
    },
    onMouseMove() {
      const item = itemRef.current;
      if (!highlightItemOnHover() || !item) {
        return;
      }

      const disabled = item.hasAttribute('disabled') || item.ariaDisabled === 'true';
      if (!isHighlighted() && !disabled) {
        item.focus();
      }
    },
  };

  return {
    compositeProps,
    compositeRef: mergedRef as RefCallback<HTMLElement>,
    index,
  };
}
