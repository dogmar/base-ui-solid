import { createRenderEffect, createSignal, omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useRenderElement } from '../../internals/useRenderElement';
import type { BaseUIComponentProps } from '../../internals/types';
import { ComboboxChipsContext } from './ComboboxChipsContext';
import { CompositeList } from '../../internals/composite/list/CompositeList';
import { useComboboxRootContext } from '../root/ComboboxRootContext';
import { handleInputPress } from '../utils/handleInputPress';

/**
 * A container for the chips in a multiselectable input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxChips(componentProps: ComboboxChips.Props): JSX.Element {
  const elementProps = omit(componentProps, 'render', 'className', 'class', 'style', 'ref');

  const store = useComboboxRootContext();

  const open = store.useState('open');
  const hasSelectionChips = store.useState('hasSelectionChips');

  const [highlightedChipIndex, setHighlightedChipIndex] = createSignal<number | undefined>(
    undefined,
    { ownedWrite: true },
  );

  // The chip highlight is a closed-popup affordance: opening the popup drops it.
  createRenderEffect(
    () => ({ open: open(), highlightedChipIndex: highlightedChipIndex() }),
    (current) => {
      if (current.open && current.highlightedChipIndex !== undefined) {
        setHighlightedChipIndex(undefined);
      }
    },
  );

  const chipsRef = { current: [] as Array<HTMLButtonElement | null> };

  const contextValue: ComboboxChipsContext = {
    highlightedChipIndex,
    setHighlightedChipIndex,
    chipsRef,
  };

  // `useRenderElement` is called inside the providers so the chips rendered as children
  // resolve the chips and composite-list contexts.
  return (
    <ComboboxChipsContext value={contextValue}>
      <CompositeList elementsRef={chipsRef}>
        {useRenderElement('div', componentProps, {
          ref: [store.context.chipsContainerRef],
          // NVDA enters browse mode instead of staying in focus mode when navigating with
          // arrow keys inside a container unless it has a toolbar role.
          props: [
            {
              get role() {
                return hasSelectionChips() ? 'toolbar' : undefined;
              },
            },
            {
              onMouseDown(event: MouseEvent) {
                handleInputPress(event, store, store.state.disabled);
              },
            },
            elementProps,
          ],
        })}
      </CompositeList>
    </ComboboxChipsContext>
  );
}

export interface ComboboxChipsState {}

export interface ComboboxChipsProps extends BaseUIComponentProps<'div', ComboboxChipsState> {}

export namespace ComboboxChips {
  export type State = ComboboxChipsState;
  export type Props = ComboboxChipsProps;
}
