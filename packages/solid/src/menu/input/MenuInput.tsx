import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { ownerDocument } from '../../base-utils/owner';
import { activeElement } from '../../base-utils/shadowDom';
import { FilterDropdownInput } from '../../filter-dropdown/input/FilterDropdownInput';
import type {
  FilterDropdownInputProps,
  FilterDropdownInputState,
} from '../../filter-dropdown/input/FilterDropdownInput';
import { useFilterDropdownValueContext } from '../../filter-dropdown/root/FilterDropdownRootContext';
import { useMenuFilterKeyDown } from '../filter-root/useMenuFilterKeyDown';
import { useMenuFilterPart } from '../filter-root/MenuFilterContext';
import { useMenuRootContext } from '../root/MenuRootContext';
import { applyRef } from '../../solid-utils/refs';
import type { RefInput } from '../../solid-utils/refs';
import type { HTMLProps } from '../../internals/types';

/**
 * A search field that filters the menu items.
 * Requires the menu to be wrapped in `Menu.FilterProvider`.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuInput(componentProps: MenuInput.Props): JSX.Element {
  useMenuFilterPart('Input');
  const { store } = useMenuRootContext();
  const value = useFilterDropdownValueContext();

  const inputProps = store.useState('inputProps');
  const activeItemId = store.useState('highlightedItemId');

  const handleKeyDown = useMenuFilterKeyDown(() => value() !== '');

  const handleInputRef = (input: HTMLInputElement | null) => {
    applyRef(componentProps.ref as RefInput<HTMLInputElement> | undefined, input);
    // Ref changes cover input removal without blur.
    store.set('inputFocused', input !== null && activeElement(ownerDocument(input)) === input);
  };

  const hostProps: HTMLProps = {
    onKeyDown: handleKeyDown,
    onFocus() {
      store.set('inputFocused', true);
    },
    onBlur() {
      store.set('inputFocused', false);
    },
  };

  return (
    <FilterDropdownInput
      {...omit(componentProps, 'ref')}
      hostProps={hostProps}
      activeItemId={activeItemId()}
      navigationProps={omitKeyDown(inputProps())}
      ref={handleInputRef}
    />
  );
}

function omitKeyDown(props: HTMLProps): HTMLProps {
  const { onKeyDown, ...navigationProps } = props;
  return navigationProps;
}

export interface MenuInputState extends FilterDropdownInputState {}
export interface MenuInputProps extends FilterDropdownInputProps {}

export namespace MenuInput {
  export type State = MenuInputState;
  export type Props = MenuInputProps;
}
