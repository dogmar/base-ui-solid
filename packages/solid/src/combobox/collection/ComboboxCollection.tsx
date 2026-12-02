import { createMemo, untrack, For } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useComboboxDerivedItemsContext } from '../root/ComboboxRootContext';
import { useGroupCollectionContext } from './GroupCollectionContext';

/**
 * Renders filtered list items.
 * Doesn't render its own HTML element.
 *
 * If rendering a flat list, pass a function child to the `List` component instead, which implicitly wraps it.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxCollection(props: ComboboxCollection.Props): JSX.Element {
  const children = untrack(() => props.children);

  const { filteredItems } = useComboboxDerivedItemsContext();
  const groupContext = useGroupCollectionContext();

  const itemsToRender = () => (groupContext ? groupContext.items() : filteredItems());

  // Keyed by item identity so unrelated store writes don't re-create every item (an item whose
  // init effect writes back to the store would otherwise loop).
  return (
    <For each={itemsToRender()}>
      {(item, index) => {
        const child = createMemo(() => {
          const currentIndex = index();
          return untrack(() => children(item, currentIndex));
        });
        return <>{child()}</>;
      }}
    </For>
  );
}

export interface ComboboxCollectionState {}

export interface ComboboxCollectionProps {
  children: (item: any, index: number) => JSX.Element;
}

export namespace ComboboxCollection {
  export type State = ComboboxCollectionState;
  export type Props = ComboboxCollectionProps;
}
