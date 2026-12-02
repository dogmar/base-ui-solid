import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { FilterDropdownInput } from '../../filter-dropdown/input/FilterDropdownInput';
import type {
  FilterDropdownInputProps,
  FilterDropdownInputState,
} from '../../filter-dropdown/input/FilterDropdownInput';
import { useFilterDropdownValueContext } from '../../filter-dropdown/root/FilterDropdownRootContext';
import type { HTMLProps } from '../../internals/types';
import { useSelectFilterPart } from '../filter-root/SelectFilterContext';
import { useSelectRootContext } from '../root/SelectRootContext';
import { useSelectFilterKeyDown } from '../filter-root/useSelectFilterKeyDown';

/**
 * A search field that filters the select items.
 * Requires the select to be wrapped in `Select.FilterProvider`.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectInput(componentProps: SelectInput.Props): JSX.Element {
  useSelectFilterPart('Input');
  const store = useSelectRootContext();
  const value = useFilterDropdownValueContext();

  const inputProps = store.useState('inputProps');
  const activeItemId = store.useState('highlightedItemId');

  const handleKeyDown = useSelectFilterKeyDown(() => value() !== '');

  const hostProps: HTMLProps = { onKeyDown: handleKeyDown };

  return (
    <FilterDropdownInput
      {...componentProps}
      hostProps={hostProps}
      activeItemId={activeItemId()}
      navigationProps={omitKeyDown(inputProps())}
    />
  );
}

function omitKeyDown(props: HTMLProps): HTMLProps {
  return omit(props, 'onKeyDown') as HTMLProps;
}

export interface SelectInputState extends FilterDropdownInputState {}
export interface SelectInputProps extends FilterDropdownInputProps {}

export namespace SelectInput {
  export type State = SelectInputState;
  export type Props = SelectInputProps;
}
