import { createSignal, omit, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { ComboboxGroupContext } from './ComboboxGroupContext';
import { GroupCollectionProvider } from '../collection/GroupCollectionContext';
import { useComboboxRootContext } from '../root/ComboboxRootContext';

/**
 * Groups related items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxGroup(componentProps: ComboboxGroup.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'items',
    'ref',
  );

  const store = useComboboxRootContext();
  const grid = store.useState('grid');

  const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true });

  const contextValue: ComboboxGroupContext = {
    labelId,
    setLabelId,
    items: () => componentProps.items,
  };

  // `useRenderElement` is deferred so the call happens inside the providers: the group's
  // children (label, collection) resolve the group and collection contexts.
  const wrappedElement = () => (
    <ComboboxGroupContext value={contextValue}>
      {useRenderElement('div', componentProps, {
        props: [
          {
            // `group` is not a valid owned element of `grid`, and `row` must be owned
            // by `grid`, `rowgroup`, or `treegrid`.
            get role() {
              return grid() ? 'rowgroup' : 'group';
            },
            get 'aria-labelledby'() {
              return labelId();
            },
          },
          elementProps,
        ],
      })}
    </ComboboxGroupContext>
  );

  // The presence of `items` is decided once, matching the React branch on the prop.
  if (untrack(() => componentProps.items)) {
    return (
      <GroupCollectionProvider items={componentProps.items!}>
        {wrappedElement()}
      </GroupCollectionProvider>
    );
  }

  return wrappedElement();
}

export interface ComboboxGroupState {}

export interface ComboboxGroupProps extends BaseUIComponentProps<'div', ComboboxGroupState> {
  /**
   * Items to be rendered within this group.
   * When provided, child `Collection` components will use these items.
   */
  items?: readonly any[] | undefined;
}

export namespace ComboboxGroup {
  export type State = ComboboxGroupState;
  export type Props = ComboboxGroupProps;
}
