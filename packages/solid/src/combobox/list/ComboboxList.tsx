import { omit, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import {
  useComboboxDerivedItemsContext,
  useComboboxFloatingContext,
  useComboboxRootContext,
} from '../root/ComboboxRootContext';
import { useComboboxPositionerContext } from '../positioner/ComboboxPositionerContext';
import { ComboboxCollection } from '../collection/ComboboxCollection';
import { CompositeList } from '../../internals/composite/list/CompositeList';
import { stopEvent } from '../../floating-ui-react/utils';
import { clickHighlightedItem } from '../utils/parts';
import { mergeProps } from '../../merge-props';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

/**
 * A list container for the items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxList(componentProps: ComboboxList.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'children',
    'ref',
  );

  const store = useComboboxRootContext();
  const floatingRootContext = useComboboxFloatingContext();
  const hasPositionerContext = Boolean(useComboboxPositionerContext(true));
  const derivedItems = useComboboxDerivedItemsContext();
  const hasItems = derivedItems.hasItems;

  const selectionMode = store.useState('selectionMode');
  const grid = store.useState('grid');
  const readOnly = store.useState('readOnly');
  const listProps = store.useState('listProps');
  const virtualized = store.useState('virtualized');
  const forceMounted = store.useState('forceMounted');

  const multiple = () => selectionMode() === 'multiple';
  const empty = () => derivedItems.filteredItems().length === 0;

  const setPositionerElement = store.useStateSetter('positionerElement');
  const setListElement = store.useStateSetter('listElement');

  const state: ComboboxListState = {
    get empty() {
      return empty();
    },
  };

  const floatingId = floatingRootContext.useState('floatingId');

  // Capture-phase listeners (`onKeyDownCapture`/`onPointerMoveCapture` in React) so the
  // keyboard/pointer flag is current before the item and list bubble handlers run.
  const captureListenersRef = (el: HTMLElement | null) => {
    if (!el) {
      return;
    }
    el.addEventListener(
      'keydown',
      () => {
        store.context.keyboardActiveRef.current = true;
      },
      true,
    );
    el.addEventListener(
      'pointermove',
      () => {
        store.context.keyboardActiveRef.current = false;
      },
      true,
    );
  };

  const defaultProps: HTMLProps = {
    // Support "closed template" API: if children is a function, implicitly wrap it
    // with a Combobox.Collection that reads items from context/root.
    // `componentProps.children` is read inside this getter — evaluated at most once by the
    // stable-children reader of `useRenderElement` — so the items are instantiated inside the
    // `CompositeList` provider below (reading it in the component body would instantiate them
    // outside of it, leaving the composite registry empty).
    get children() {
      const children = untrack(() => componentProps.children);
      // A compiled single JSX child is also a function, but a lazy element thunk takes no
      // arguments while the mapping callback receives `(item, index)`.
      if (typeof children === 'function' && children.length > 0) {
        return (
          <ComboboxCollection>
            {children as (item: any, index: number) => JSX.Element}
          </ComboboxCollection>
        );
      }
      return children as JSX.Element;
    },
    tabindex: -1,
    get id() {
      return floatingId();
    },
    get role() {
      return grid() ? 'grid' : 'listbox';
    },
    get 'aria-multiselectable'() {
      return multiple() ? 'true' : undefined;
    },
    // On a grid the attribute describes cell editability, not selection, so it's left to the
    // combobox element in that mode.
    get 'aria-readonly'() {
      return !grid() && readOnly() ? 'true' : undefined;
    },
    onKeyDown(event: KeyboardEvent) {
      if (store.state.disabled || store.state.readOnly) {
        return;
      }

      if (event.key === 'Enter') {
        const activeIndex = store.state.activeIndex;

        if (activeIndex == null) {
          // Allow form submission when no item is highlighted.
          return;
        }

        stopEvent(event);
        clickHighlightedItem(store, activeIndex, event);
      }
    },
  };

  // Deferred so the call happens inside the `CompositeList` provider below: the rendered
  // items register themselves (elements, values, labels) through that context.
  const renderElement = () =>
    useRenderElement('div', componentProps, {
      state,
      ref: [
        setListElement,
        captureListenersRef,
        hasPositionerContext ? null : setPositionerElement,
      ],
      props: [(merged) => mergeProps(merged, listProps()), defaultProps, elementProps],
    });

  // With the `items` prop, typeahead labels are derived from the items so they survive the list
  // unmounting (unmounting clears the registered labels). Rendered labels only need to be
  // registered when the list is force-mounted to match browser autofill against rendered text.
  const labelsRef = () => (hasItems() && !forceMounted() ? undefined : store.context.labelsRef);

  // `virtualized` must be stable for an item's lifetime (mirrors the React note), so the
  // branch is decided once.
  if (untrack(virtualized)) {
    return <IsolateChildren>{renderElement()}</IsolateChildren>;
  }

  // Isolated so re-resolutions of surrounding insertion scopes cannot re-create
  // the list element (whose ref writes reactive state).
  return (
    <CompositeList elementsRef={store.context.listRef} labelsRef={labelsRef()}>
      <IsolateChildren>{renderElement()}</IsolateChildren>
    </CompositeList>
  );
}

export interface ComboboxListState {
  /**
   * Whether the list is empty.
   */
  empty: boolean;
}

export interface ComboboxListProps extends Omit<
  BaseUIComponentProps<'div', ComboboxListState>,
  'children'
> {
  children?: JSX.Element | ((item: any, index: number) => JSX.Element);
}

export namespace ComboboxList {
  export type State = ComboboxListState;
  export type Props = ComboboxListProps;
}
