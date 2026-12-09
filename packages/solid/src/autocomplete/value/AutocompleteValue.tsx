import { createMemo } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useComboboxInputValueContext } from '../../combobox/root/ComboboxRootContext';

/**
 * The current value of the autocomplete.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function AutocompleteValue(props: AutocompleteValue.Props): JSX.Element {
  const inputValue = useComboboxInputValueContext();

  // Read once, like `Combobox.Value` and `Select.Value`: each read of the children getter builds
  // new nodes, and the memo below re-runs when a render function's input value changes.
  const childrenProp = createMemo(() => props.children as unknown);

  const returnValue = createMemo((): JSX.Element => {
    const children = childrenProp();
    if (typeof children === 'function') {
      return children(String(inputValue()));
    }
    if (children != null) {
      return children as JSX.Element;
    }
    return inputValue() as JSX.Element;
  });

  return <>{returnValue()}</>;
}

export interface AutocompleteValueState {}

export interface AutocompleteValueProps {
  children?: JSX.Element | ((value: string) => JSX.Element) | undefined;
}

export namespace AutocompleteValue {
  export type State = AutocompleteValueState;
  export type Props = AutocompleteValueProps;
}
