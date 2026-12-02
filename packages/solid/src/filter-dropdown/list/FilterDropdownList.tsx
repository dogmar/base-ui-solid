import { createRenderEffect, omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { getTarget } from '../../base-utils/shadowDom';
import { EMPTY_OBJECT } from '../../base-utils/empty';
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { useFilterDropdownRootContext } from '../root/FilterDropdownRootContext';
import { FilterDropdownGroupContext } from '../group/FilterDropdownGroupContext';
import { useRenderedId } from '../../internals/resolveRenderedId';
import { refocusOwner } from '../utils/refocusOwner';
import { mergeProps } from '../../merge-props';

/**
 * @internal
 */
export function FilterDropdownList(componentProps: FilterDropdownList.Props): JSX.Element {
  // `id` is resolved by `useRenderedId`.
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'id',
    'internalProps',
    'ref',
    'children',
  );
  const context = useFilterDropdownRootContext();

  // Set from a press until the focus it causes, which on touch arrives after the touch ends.
  let pointerPress = false;

  const [id, registerIdRef] = useRenderedId(
    componentProps,
    () => context.defaultListId,
    context.setRenderedListId,
  );

  // Solid port note: React re-runs the id ref when its identity changes with the id; here the
  // rendered element re-publishes an id change itself.
  let listElement: HTMLElement | null = null;
  const handleListRef = (element: HTMLElement | null) => {
    listElement = element;
    registerIdRef(element);
  };
  createRenderEffect(id, () => {
    if (listElement) {
      registerIdRef(listElement);
    }
  });

  const defaultProps: HTMLProps = {
    // Chromium includes scrollable elements in sequential focus navigation by default.
    tabindex: -1,
    get id() {
      return id();
    },
    onFocus(event: FocusEvent) {
      // A press on the list's own content, such as its background, a group, or a group label,
      // focuses the list. A screen reader moving its cursor onto the list focuses it too, and
      // keeps it so its options stay reachable.
      const owner = context.focusOwnerRef.current;
      const pressed = pointerPress;
      pointerPress = false;
      if (
        pressed &&
        owner &&
        event.relatedTarget === owner &&
        getTarget(event) === event.currentTarget
      ) {
        refocusOwner(owner);
      }
    },
    onPointerMove() {
      context.setKeyboardModality(false);
    },
    onPointerDown() {
      context.setKeyboardModality(false);
      pointerPress = true;
    },
    onClick() {
      pointerPress = false;
    },
    onPointerCancel() {
      pointerPress = false;
    },
  };

  return useRenderElement('div', componentProps, {
    ref: [handleListRef],
    props: [
      defaultProps,
      // The host's own props: a props getter keeps them reactive.
      (merged: HTMLProps) => mergeProps(merged, componentProps.internalProps ?? EMPTY_OBJECT),
      elementProps,
      {
        // The list's groups and items belong to this root's query. A nested root's list renders
        // inside an enclosing group, which must not count them as its own members.
        get children() {
          return (
            <FilterDropdownGroupContext value={null}>
              {componentProps.children}
            </FilterDropdownGroupContext>
          );
        },
      },
    ],
  });
}

export interface FilterDropdownListState {}

export interface FilterDropdownListProps extends BaseUIComponentProps<
  'div',
  FilterDropdownListState
> {
  id?: string | undefined;
  /**
   * The host's own props, kept apart from the consumer's so that `className` and `style`
   * functions are resolved rather than merged as strings.
   */
  internalProps?: HTMLProps | undefined;
}

export namespace FilterDropdownList {
  export type Props = FilterDropdownListProps;
  export type State = FilterDropdownListState;
}
