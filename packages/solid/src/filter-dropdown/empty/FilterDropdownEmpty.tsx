import { createRenderEffect, createSignal, omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { useFilterDropdownItemContext } from '../root/FilterDropdownRootContext';
import { useInitialLiveRegionTextMutation } from '../../internals/useInitialLiveRegionTextMutation';

/**
 * @internal
 */
export function FilterDropdownEmpty(componentProps: FilterDropdownEmpty.Props): JSX.Element {
  const elementProps = omit(componentProps, 'render', 'className', 'class', 'style', 'ref');
  const { store } = useFilterDropdownItemContext();
  const isEmpty = store.useState('isEmpty');

  // Items mounting in the same pass register as they are created, possibly after this part.
  // Deciding once they have keeps the children from mounting for a frame on every open.
  const [ready, setReady] = createSignal(false, { ownedWrite: true });
  createRenderEffect(
    () => undefined,
    () => {
      setReady(true);
    },
  );

  const visible = () => ready() && isEmpty();
  const emptyRef = useInitialLiveRegionTextMutation<HTMLDivElement>(visible);

  return useRenderElement('div', componentProps, {
    enabled: visible,
    ref: [emptyRef],
    props: [
      {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
      },
      elementProps,
    ],
  });
}

export interface FilterDropdownEmptyState {}

export interface FilterDropdownEmptyProps extends BaseUIComponentProps<
  'div',
  FilterDropdownEmptyState
> {}

export namespace FilterDropdownEmpty {
  export type Props = FilterDropdownEmptyProps;
  export type State = FilterDropdownEmptyState;
}
